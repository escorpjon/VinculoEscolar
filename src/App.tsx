import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  Bell,
  BellOff,
  BookOpen,
  Building2,
  Check,
  Copy,
  Lock,
  LogOut,
  Palette,
  QrCode,
  Scale,
  Share2,
  Shield,
  ShieldCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DirectivoDashboard } from './components/DirectivoDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  LegalAndLopnnaModal,
  LegalTab,
  SupportCenterModal,
  UserManualsModal,
} from './components/LegalSupportAndManuals';
import { AccountOnboardingView, LoginLandingView } from './components/LoginAndOnboarding';
import { ParentPortal } from './components/ParentPortal';
import { OfflineIndicator, PWAInstallButton, ShareAppModal } from './components/PWAControls';
import { PorteroTerminal } from './components/PorteroTerminal';
import { TeacherTerminal } from './components/TeacherTerminal';
import { auth, db, handleFirestoreError, OperationType, signOutUser, testConnection } from './lib/firebase';
import { flushOfflineQueue } from './lib/offlineQueue';
import {
  applyThemeToDocument,
  cancelPickupAuthorization,
  claimPendingParentInvites,
  claimPendingStaffInvites,
  fetchMyOwnedSchools,
  fetchMyStaffMembership,
  fetchSchoolById,
  getOrCreateUserProfile,
  lookupSchoolByCode,
  updateUserPreferences,
} from './lib/schoolService';
import { dispatchSystemNotification, playAlertSound, requestNotificationPermission } from './lib/soundAlerts';
import {
  AlertIncident,
  AnnouncementEvent,
  AttendanceRecord,
  GradeRecord,
  IncidentCategory,
  JustificationTolerance,
  MedicalSheet,
  OperationLog,
  ParentLink,
  PaymentRecord,
  PickupAuthorization,
  Salon,
  ScheduleBlock,
  School,
  SchoolMember,
  StaffInvite,
  Student,
  Subject,
  ThemePreference,
  UserProfile,
} from './types/domain';

type ActiveWorkspace = 'representante' | 'directivo' | 'docente' | 'portero' | 'onboarding';

const LOGO_URL = '/src/assets/images/vinculo_logo_1797451878922.jpg';

const THEME_OPTIONS: { id: ThemePreference; label: string }[] = [
  { id: 'institucional', label: 'Institucional' },
  { id: 'claro', label: 'Claro' },
  { id: 'oscuro', label: 'Oscuro' },
  { id: 'alto_contraste', label: 'Alto Contraste' },
];

function MainAppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [ownedSchools, setOwnedSchools] = useState<School[]>([]);
  const [activeSchool, setActiveSchool] = useState<School | null>(null);
  const [staffMember, setStaffMember] = useState<SchoolMember | null>(null);
  const [workspace, setWorkspace] = useState<ActiveWorkspace>('representante');

  // Shared / Active Data
  const [parentLinks, setParentLinks] = useState<ParentLink[]>([]);
  const [schoolParentLinks, setSchoolParentLinks] = useState<ParentLink[]>([]);
  const [salons, setSalons] = useState<Salon[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [schedules, setSchedules] = useState<ScheduleBlock[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [medicalByStudentId, setMedicalByStudentId] = useState<Record<string, MedicalSheet>>({});
  const [categories, setCategories] = useState<IncidentCategory[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [alerts, setAlerts] = useState<AlertIncident[]>([]);
  const [pickups, setPickups] = useState<PickupAuthorization[]>([]);
  const [justifications, setJustifications] = useState<JustificationTolerance[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementEvent[]>([]);
  const [members, setMembers] = useState<SchoolMember[]>([]);
  const [staffInvites, setStaffInvites] = useState<StaffInvite[]>([]);
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [operations, setOperations] = useState<OperationLog[]>([]);

  // Parent Multi-School Cache
  const [parentSchoolsById, setParentSchoolsById] = useState<Record<string, School>>({});
  const [parentStudentsById, setParentStudentsById] = useState<Record<string, Student>>({});
  const [parentMedicalById, setParentMedicalById] = useState<Record<string, MedicalSheet>>({});
  const [parentAlerts, setParentAlerts] = useState<AlertIncident[]>([]);
  const [parentAttendance, setParentAttendance] = useState<AttendanceRecord[]>([]);
  const [parentPickups, setParentPickups] = useState<PickupAuthorization[]>([]);
  const [parentJustifications, setParentJustifications] = useState<JustificationTolerance[]>([]);
  const [parentPayments, setParentPayments] = useState<PaymentRecord[]>([]);
  const [parentGrades, setParentGrades] = useState<GradeRecord[]>([]);
  const [parentSchedules, setParentSchedules] = useState<ScheduleBlock[]>([]);
  const [parentAnnouncements, setParentAnnouncements] = useState<AnnouncementEvent[]>([]);

  // UI & Preferences State
  const [shareOpen, setShareOpen] = useState(false);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTab>('lopnna');
  const [manualsOpen, setManualsOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [staffJoinCode, setStaffJoinCode] = useState('');
  const [staffJoinError, setStaffJoinError] = useState('');
  const [showStaffJoinModal, setShowStaffJoinModal] = useState(false);
  const [notifPermission, setNotifPermission] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [pinEntry, setPinEntry] = useState('');
  const [pinError, setPinError] = useState('');

  const openLegalModal = useCallback((tab: LegalTab) => {
    setLegalModalTab(tab);
    setLegalModalOpen(true);
  }, []);

  const seenAlertIdsRef = useRef<Set<string>>(new Set());
  const initialAlertsLoadedRef = useRef(false);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setProfile(null);
        setOwnedSchools([]);
        setActiveSchool(null);
        setStaffMember(null);
        setParentLinks([]);
      }
    });
    return () => unsub();
  }, []);

  const loadAccountContext = useCallback(async (u: User, preferredSchoolId?: string) => {
    const prof = await getOrCreateUserProfile({
      uid: u.uid,
      email: u.email || '',
      displayName: u.displayName || 'Representante',
      photoUrl: u.photoURL || undefined,
    });
    setProfile(prof);
    applyThemeToDocument(prof.themePreference || 'institucional');

    await claimPendingParentInvites({
      uid: u.uid,
      email: u.email || '',
      displayName: prof.displayName,
      whatsappPhone: prof.whatsappPhone,
    });

    const claimedStaffSchoolId = await claimPendingStaffInvites({
      uid: u.uid,
      email: u.email || '',
      displayName: prof.displayName,
      whatsappPhone: prof.whatsappPhone,
    });

    if (claimedStaffSchoolId && !prof.activeSchoolId) {
      await updateUserPreferences(u.uid, { activeSchoolId: claimedStaffSchoolId });
    }

    const owned = await fetchMyOwnedSchools(u.uid);
    setOwnedSchools(owned);

    const candidateSchoolId = preferredSchoolId || prof.activeSchoolId || claimedStaffSchoolId || owned[0]?.id;
    let resolvedSchool: School | null = null;
    let resolvedMember: SchoolMember | null = null;

    if (candidateSchoolId) {
      resolvedMember = await fetchMyStaffMembership(candidateSchoolId, u.uid);
      if (resolvedMember && resolvedMember.active) {
        resolvedSchool = await fetchSchoolById(candidateSchoolId);
      } else {
        resolvedMember = null;
      }
    }

    setActiveSchool(resolvedSchool);
    setStaffMember(resolvedMember);

    if (resolvedMember) {
      if (resolvedMember.role === 'directivo' || resolvedMember.role === 'secretaria') {
        setWorkspace('directivo');
      } else if (resolvedMember.role === 'portero') {
        setWorkspace('portero');
      } else {
        setWorkspace('docente');
      }
    } else {
      setWorkspace('representante');
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    void loadAccountContext(user);
    void flushOfflineQueue();
  }, [authReady, user, loadAccountContext]);

  // Listen to user's own parentLinks
  useEffect(() => {
    if (!authReady || !user) return;
    const q = query(collection(db, 'parentLinks'), where('parentUid', '==', user.uid), limit(30));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ParentLink, 'id'>) }));
        setParentLinks(list);
      },
      (err) => {
        console.warn('Error leyendo vínculos familiares:', err.message);
      }
    );
    return () => unsub();
  }, [authReady, user]);

  // Trigger onboarding automatically only if user has neither school staff role nor any parentLinks
  const hasAnyLinkOrSchool = Boolean(staffMember || ownedSchools.length > 0 || parentLinks.length > 0);
  useEffect(() => {
    if (authReady && user && profile && !hasAnyLinkOrSchool && workspace !== 'onboarding') {
      setWorkspace('onboarding');
    }
  }, [authReady, user, profile, hasAnyLinkOrSchool, workspace]);

  // Alert audio + OS/PWA notification trigger helper
  const processIncomingAlerts = useCallback(
    (incoming: AlertIncident[]) => {
      if (!profile) return;
      if (!initialAlertsLoadedRef.current) {
        incoming.forEach((a) => seenAlertIdsRef.current.add(a.id));
        initialAlertsLoadedRef.current = true;
        return;
      }
      incoming.forEach((a) => {
        if (!seenAlertIdsRef.current.has(a.id)) {
          seenAlertIdsRef.current.add(a.id);
          if (a.status !== 'resuelta') {
            playAlertSound(a.soundLevel, profile.soundEnabled);
            if (profile.notificationsEnabled) {
              void dispatchSystemNotification({
                title: `${a.categoryName} · ${a.studentName}`,
                body: `${a.timeHHMM} · ${a.description}`,
                critical: a.soundLevel === 'fuerte',
                tag: `alert-${a.id}`,
              });
            }
          }
        }
      });
    },
    [profile]
  );

  // STAFF REAL-TIME LISTENERS (strictly scoped to activeSchool.id)
  useEffect(() => {
    if (!authReady || !user || !activeSchool || !staffMember) return;
    if (workspace !== 'directivo' && workspace !== 'docente' && workspace !== 'portero') return;

    const schoolId = activeSchool.id;
    const isAdminOrSec = staffMember.role === 'directivo' || staffMember.role === 'secretaria';
    const isPortero = staffMember.role === 'portero';
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'schools', schoolId, 'salons'), limit(100)),
        (s) => setSalons(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Salon, 'id'>) }))),
        (err) => handleFirestoreError(err, OperationType.LIST, `schools/${schoolId}/salons`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'schools', schoolId, 'subjects'), limit(100)),
        (s) => setSubjects(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Subject, 'id'>) }))),
        (err) => handleFirestoreError(err, OperationType.LIST, `schools/${schoolId}/subjects`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'schools', schoolId, 'schedules'), limit(150)),
        (s) => setSchedules(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ScheduleBlock, 'id'>) }))),
        (err) => handleFirestoreError(err, OperationType.LIST, `schools/${schoolId}/schedules`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'schools', schoolId, 'students'), limit(300)),
        (s) => setStudents(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Student, 'id'>) }))),
        (err) => handleFirestoreError(err, OperationType.LIST, `schools/${schoolId}/students`)
      )
    );

    if (!isPortero) {
      const medQ =
        staffMember.role === 'profesor'
          ? query(collection(db, 'schools', schoolId, 'medicalSheets'), where('visibleToTeachers', '==', true), limit(300))
          : query(collection(db, 'schools', schoolId, 'medicalSheets'), limit(300));
      unsubs.push(
        onSnapshot(
          medQ,
          (s) => {
            const map: Record<string, MedicalSheet> = {};
            s.docs.forEach((d) => {
              map[d.id] = d.data() as MedicalSheet;
            });
            setMedicalByStudentId(map);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `schools/${schoolId}/medicalSheets`)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'schools', schoolId, 'grades'), orderBy('createdAt', 'desc'), limit(200)),
          (s) => setGrades(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GradeRecord, 'id'>) }))),
          (err) => handleFirestoreError(err, OperationType.LIST, `schools/${schoolId}/grades`)
        )
      );
    }

    unsubs.push(
      onSnapshot(
        query(collection(db, 'schools', schoolId, 'incidentCategories'), orderBy('order'), limit(100)),
        (s) => setCategories(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<IncidentCategory, 'id'>) }))),
        (err) => handleFirestoreError(err, OperationType.LIST, `schools/${schoolId}/incidentCategories`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'schools', schoolId, 'attendance'), orderBy('createdAt', 'desc'), limit(150)),
        (s) => setAttendance(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }))),
        (err) => handleFirestoreError(err, OperationType.LIST, `schools/${schoolId}/attendance`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'schools', schoolId, 'alerts'), orderBy('createdAt', 'desc'), limit(100)),
        (s) => {
          const list = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AlertIncident, 'id'>) }));
          setAlerts(list);
          processIncomingAlerts(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `schools/${schoolId}/alerts`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'schools', schoolId, 'justifications'), limit(100)),
        (s) => setJustifications(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<JustificationTolerance, 'id'>) }))),
        (err) => handleFirestoreError(err, OperationType.LIST, `schools/${schoolId}/justifications`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'schools', schoolId, 'announcements'), orderBy('createdAt', 'desc'), limit(50)),
        (s) => setAnnouncements(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AnnouncementEvent, 'id'>) }))),
        (err) => handleFirestoreError(err, OperationType.LIST, `schools/${schoolId}/announcements`)
      )
    );

    if (isAdminOrSec) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'parentLinks'), where('schoolId', '==', schoolId), limit(100)),
          (s) => setSchoolParentLinks(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ParentLink, 'id'>) }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'parentLinks')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'schools', schoolId, 'payments'), limit(200)),
          (s) => setPayments(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }))),
          (err) => handleFirestoreError(err, OperationType.LIST, `schools/${schoolId}/payments`)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'schools', schoolId, 'members'), limit(100)),
          (s) => setMembers(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SchoolMember, 'id'>) }))),
          (err) => handleFirestoreError(err, OperationType.LIST, `schools/${schoolId}/members`)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'staffInvites'), where('schoolId', '==', schoolId), limit(50)),
          (s) => setStaffInvites(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StaffInvite, 'id'>) }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'staffInvites')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'schools', schoolId, 'operations'), orderBy('createdAt', 'desc'), limit(30)),
          (s) => setOperations(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OperationLog, 'id'>) }))),
          (err) => handleFirestoreError(err, OperationType.LIST, `schools/${schoolId}/operations`)
        )
      );
    }

    return () => unsubs.forEach((fn) => fn());
  }, [authReady, user, activeSchool, staffMember, workspace, processIncomingAlerts]);

  // PARENT REAL-TIME LISTENERS (strictly scoped by authorizedParentUids across all linked schools)
  const activeParentSchoolIds = useMemo(
    () => Array.from(new Set(parentLinks.filter((l) => l.status === 'activo').map((l) => l.schoolId))),
    [parentLinks]
  );

  useEffect(() => {
    if (!authReady || !user || activeParentSchoolIds.length === 0) return;

    const unsubs: Array<() => void> = [];
    const uid = user.uid;

    // Fetch each school metadata
    Promise.all(activeParentSchoolIds.map((sid) => fetchSchoolById(sid)))
      .then((list) => {
        const map: Record<string, School> = {};
        list.forEach((sc) => {
          if (sc) map[sc.id] = sc;
        });
        setParentSchoolsById(map);
      })
      .catch(() => {});

    activeParentSchoolIds.forEach((sid) => {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'schools', sid, 'students'), where('authorizedParentUids', 'array-contains', uid), limit(20)),
          (s) =>
            setParentStudentsById((prev) => {
              const next = { ...prev };
              s.docs.forEach((d) => {
                next[d.id] = { id: d.id, ...(d.data() as Omit<Student, 'id'>) };
              });
              return next;
            }),
          (err) => console.warn('Parent students sync:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'schools', sid, 'medicalSheets'), where('authorizedParentUids', 'array-contains', uid), limit(20)),
          (s) =>
            setParentMedicalById((prev) => {
              const next = { ...prev };
              s.docs.forEach((d) => {
                next[d.id] = d.data() as MedicalSheet;
              });
              return next;
            }),
          (err) => console.warn('Parent medical sync:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'schools', sid, 'alerts'), where('authorizedParentUids', 'array-contains', uid), limit(50)),
          (s) => {
            const incoming = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AlertIncident, 'id'>) }));
            setParentAlerts((prev) => {
              const others = prev.filter((x) => x.schoolId !== sid);
              return [...incoming, ...others];
            });
            processIncomingAlerts(incoming);
          },
          (err) => console.warn('Parent alerts sync:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'schools', sid, 'attendance'), where('authorizedParentUids', 'array-contains', uid), limit(80)),
          (s) => {
            const incoming = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }));
            setParentAttendance((prev) => [...incoming, ...prev.filter((x) => x.schoolId !== sid)]);
          },
          (err) => console.warn('Parent attendance sync:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'schools', sid, 'pickups'), where('authorizedParentUids', 'array-contains', uid), limit(40)),
          (s) => {
            const incoming = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PickupAuthorization, 'id'>) }));
            setParentPickups((prev) => [...incoming, ...prev.filter((x) => x.schoolId !== sid)]);
          },
          (err) => console.warn('Parent pickups sync:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'schools', sid, 'justifications'), where('authorizedParentUids', 'array-contains', uid), limit(40)),
          (s) => {
            const incoming = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<JustificationTolerance, 'id'>) }));
            setParentJustifications((prev) => [...incoming, ...prev.filter((x) => x.schoolId !== sid)]);
          },
          (err) => console.warn('Parent justifications sync:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'schools', sid, 'payments'), where('authorizedParentUids', 'array-contains', uid), limit(60)),
          (s) => {
            const incoming = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }));
            setParentPayments((prev) => [...incoming, ...prev.filter((x) => x.schoolId !== sid)]);
          },
          (err) => console.warn('Parent payments sync:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'schools', sid, 'grades'), where('authorizedParentUids', 'array-contains', uid), limit(60)),
          (s) => {
            const incoming = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GradeRecord, 'id'>) }));
            setParentGrades((prev) => [...incoming, ...prev.filter((x) => x.schoolId !== sid)]);
          },
          (err) => console.warn('Parent grades sync:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'schools', sid, 'schedules'), limit(120)),
          (s) => {
            const incoming = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ScheduleBlock, 'id'>) }));
            setParentSchedules((prev) => [...incoming, ...prev.filter((x) => x.schoolId !== sid)]);
          },
          (err) => console.warn('Parent schedules sync:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'schools', sid, 'announcements'), limit(40)),
          (s) => {
            const incoming = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AnnouncementEvent, 'id'>) }));
            setParentAnnouncements((prev) => [...incoming, ...prev.filter((x) => x.schoolId !== sid)]);
          },
          (err) => console.warn('Parent announcements sync:', err.message)
        )
      );
    });

    return () => unsubs.forEach((fn) => fn());
  }, [authReady, user, activeParentSchoolIds, processIncomingAlerts]);

  const handleThemeChange = async (theme: ThemePreference) => {
    applyThemeToDocument(theme);
    if (profile) {
      setProfile({ ...profile, themePreference: theme });
      await updateUserPreferences(profile.uid, { themePreference: theme });
    }
  };

  const handleToggleSound = async () => {
    if (!profile) return;
    const next = !profile.soundEnabled;
    setProfile({ ...profile, soundEnabled: next });
    await updateUserPreferences(profile.uid, { soundEnabled: next });
    if (next) playAlertSound('normal', true);
  };

  const handleEnableNotifications = async () => {
    const res = await requestNotificationPermission();
    setNotifPermission(res);
    if (res === 'granted') {
      playAlertSound('normal', true);
      void dispatchSystemNotification({
        title: 'VínculoEscolar — Alertas Activas',
        body: 'Recibirás notificaciones prioritarias en este dispositivo.',
      });
    }
  };

  const handleJoinAsStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setStaffJoinError('');
    const dir = await lookupSchoolByCode(staffJoinCode);
    if (!dir) {
      setStaffJoinError('Código de plantel no encontrado.');
      return;
    }
    const mem = await fetchMyStaffMembership(dir.schoolId, user.uid);
    if (!mem || !mem.active) {
      setStaffJoinError(
        `Tu UID (${user.uid}) aún no está autorizado como personal en ${dir.schoolName}. Comparte tu UID con la Dirección.`
      );
      return;
    }
    await updateUserPreferences(user.uid, { activeSchoolId: dir.schoolId });
    await loadAccountContext(user, dir.schoolId);
    setShowStaffJoinModal(false);
    setStaffJoinCode('');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--ve-bg)] text-[var(--ve-text)]">
        <p className="text-sm font-semibold">Conectando de forma segura...</p>
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <>
        <LoginLandingView
          onShareClick={() => setShareOpen(true)}
          onOpenManuals={() => setManualsOpen(true)}
          onOpenLegal={openLegalModal}
        />
        <ShareAppModal open={shareOpen} onClose={() => setShareOpen(false)} />
        <LegalAndLopnnaModal
          open={legalModalOpen}
          initialTab={legalModalTab}
          onClose={() => setLegalModalOpen(false)}
        />
        <UserManualsModal
          open={manualsOpen}
          initialRole="directivo"
          onClose={() => setManualsOpen(false)}
        />
      </>
    );
  }

  const canDirectivo = Boolean(staffMember && (staffMember.role === 'directivo' || staffMember.role === 'secretaria'));
  const canDocente = Boolean(
    staffMember && ['directivo', 'profesor', 'enfermeria', 'orientador'].includes(staffMember.role)
  );
  const canPortero = Boolean(staffMember && ['directivo', 'secretaria', 'portero'].includes(staffMember.role));

  return (
    <div className="min-h-screen bg-[var(--ve-bg)] text-[var(--ve-text)]">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--ve-border)] bg-[var(--ve-surface)]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <img
              src={LOGO_URL}
              alt="Logo VínculoEscolar"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl object-cover border border-[var(--ve-border)]"
            />
            <div>
              <p className="text-base font-extrabold tracking-tight text-[var(--ve-primary)] leading-none">
                VínculoEscolar
              </p>
              <p className="text-[11px] text-[var(--ve-text-muted)] mt-0.5 truncate max-w-[160px] sm:max-w-xs">
                {activeSchool ? activeSchool.name : 'Portal Familiar'}
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setWorkspace('representante')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                workspace === 'representante'
                  ? 'bg-[var(--ve-primary)] text-white'
                  : 'text-[var(--ve-text-muted)] hover:bg-[var(--ve-surface-alt)]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Representante
            </button>
            {canDirectivo && (
              <button
                type="button"
                onClick={() => setWorkspace('directivo')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  workspace === 'directivo'
                    ? 'bg-[var(--ve-primary)] text-white'
                    : 'text-[var(--ve-text-muted)] hover:bg-[var(--ve-surface-alt)]'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                Dirección
              </button>
            )}
            {canDocente && (
              <button
                type="button"
                onClick={() => setWorkspace('docente')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  workspace === 'docente'
                    ? 'bg-[var(--ve-primary)] text-white'
                    : 'text-[var(--ve-text-muted)] hover:bg-[var(--ve-surface-alt)]'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                Docente
              </button>
            )}
            {canPortero && (
              <button
                type="button"
                onClick={() => setWorkspace('portero')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  workspace === 'portero'
                    ? 'bg-[var(--ve-primary)] text-white'
                    : 'text-[var(--ve-text-muted)] hover:bg-[var(--ve-surface-alt)]'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                Portería
              </button>
            )}
            <button
              type="button"
              onClick={() => setWorkspace('onboarding')}
              className={`rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                workspace === 'onboarding'
                  ? 'bg-[var(--ve-primary)] text-white'
                  : 'text-[var(--ve-text-muted)] hover:bg-[var(--ve-surface-alt)]'
              }`}
            >
              + Plantel
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setManualsOpen(true)}
              title="Cómo usar VínculoEscolar"
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--ve-border)] px-2.5 py-2 text-xs font-semibold hover:bg-[var(--ve-surface-alt)] cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[var(--ve-primary)]" />
              <span className="hidden md:inline">Manual</span>
            </button>
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              title="Compartir VínculoEscolar"
              className="p-2 rounded-xl border border-[var(--ve-border)] hover:bg-[var(--ve-surface-alt)] cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => signOutUser()}
              title="Cerrar sesión"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ve-border)] px-3 py-2 text-xs font-semibold hover:bg-[var(--ve-surface-alt)] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Barra Multimedia, Temas, PWA y Acceso Personal */}
      <div className="border-b border-[var(--ve-border)] bg-[var(--ve-surface-alt)]/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[var(--ve-text-muted)] inline-flex items-center gap-1">
              <Palette className="w-3.5 h-3.5" />
              Tema:
            </span>
            <select
              value={profile.themePreference}
              onChange={(e) => handleThemeChange(e.target.value as ThemePreference)}
              aria-label="Seleccionar tema visual"
              className="rounded-lg border border-[var(--ve-border)] bg-[var(--ve-surface)] px-2.5 py-1 font-semibold"
            >
              {THEME_OPTIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleToggleSound}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--ve-border)] bg-[var(--ve-surface)] px-2.5 py-1 font-semibold cursor-pointer"
            >
              {profile.soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-600" /> : <VolumeX className="w-3.5 h-3.5" />}
              {profile.soundEnabled ? 'Audio Activo' : 'Silenciado'}
            </button>

            <button
              type="button"
              onClick={() => playAlertSound('fuerte', true)}
              className="rounded-lg border border-[var(--ve-border)] bg-[var(--ve-surface)] px-2.5 py-1 font-semibold hover:opacity-80 cursor-pointer"
            >
              Probar Alarma
            </button>

            <button
              type="button"
              onClick={handleEnableNotifications}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                notifPermission === 'granted'
                  ? 'bg-emerald-600 text-white'
                  : 'border border-[var(--ve-border)] bg-[var(--ve-surface)]'
              }`}
            >
              {notifPermission === 'granted' ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
              {notifPermission === 'granted' ? 'Alertas Push Activas' : 'Activar Push'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(user.uid);
                setCopiedUid(true);
                window.setTimeout(() => setCopiedUid(false), 1800);
              }}
              title="Copiar tu UID para que un colegio te agregue como docente o portero"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--ve-border)] bg-[var(--ve-surface)] px-2.5 py-1 font-mono-tabular cursor-pointer"
            >
              {copiedUid ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              UID: {user.uid.slice(0, 8)}...
            </button>
            <button
              type="button"
              onClick={() => setShowStaffJoinModal(true)}
              className="rounded-lg border border-[var(--ve-border)] bg-[var(--ve-surface)] px-2.5 py-1 font-semibold cursor-pointer"
            >
              Entrar como Personal
            </button>
            <PWAInstallButton compact />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {workspace === 'onboarding' && (
          <AccountOnboardingView
            profile={profile}
            ownedSchools={ownedSchools}
            onCompleted={(createdSchoolId) => {
              void loadAccountContext(user, createdSchoolId);
            }}
            onOpenLegal={openLegalModal}
          />
        )}

        {workspace === 'representante' && (
          <>
            {profile.pinHash && !pinUnlocked ? (
              <div className="max-w-sm mx-auto my-12 rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-4 text-center">
                <Lock className="w-8 h-8 mx-auto text-[var(--ve-primary)]" />
                <h2 className="text-lg font-extrabold">Portal Familiar Protegido por PIN</h2>
                <p className="text-xs text-[var(--ve-text-muted)]">
                  Ingresa tu PIN de seguridad para ver las fichas médicas y alertas de tus hijos.
                </p>
                {pinError && <p className="text-xs font-bold text-red-600">{pinError}</p>}
                <input
                  type="password"
                  maxLength={6}
                  value={pinEntry}
                  onChange={(e) => setPinEntry(e.target.value.replace(/\D/g, ''))}
                  placeholder="PIN"
                  className="w-full text-center rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-4 py-2.5 text-lg font-mono-tabular tracking-widest"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (pinEntry === profile.pinHash) {
                      setPinUnlocked(true);
                      setPinError('');
                    } else {
                      setPinError('PIN incorrecto.');
                    }
                  }}
                  className="w-full rounded-xl bg-[var(--ve-primary)] py-2.5 text-sm font-bold text-white cursor-pointer"
                >
                  Desbloquear
                </button>
              </div>
            ) : (
              <ParentPortal
                profile={profile}
                parentLinks={parentLinks}
                schoolsById={parentSchoolsById}
                studentsById={parentStudentsById}
                medicalByStudentId={parentMedicalById}
                alerts={parentAlerts}
                attendance={parentAttendance}
                schedules={parentSchedules}
                pickups={parentPickups}
                justifications={parentJustifications}
                payments={parentPayments}
                grades={parentGrades}
                announcements={parentAnnouncements}
                onCancelPickup={cancelPickupAuthorization}
                onProfileUpdated={(next) => setProfile({ ...profile, ...next })}
              />
            )}
          </>
        )}

        {workspace === 'directivo' && activeSchool && canDirectivo && (
          <DirectivoDashboard
            school={activeSchool}
            profile={profile}
            salons={salons}
            subjects={subjects}
            schedules={schedules}
            students={students}
            medicalSheets={medicalByStudentId}
            categories={categories}
            attendance={attendance}
            alerts={alerts}
            parentLinks={schoolParentLinks}
            justifications={justifications}
            payments={payments}
            announcements={announcements}
            members={members}
            staffInvites={staffInvites}
            grades={grades}
            operations={operations}
            onOpenSupport={() => setSupportOpen(true)}
          />
        )}

        {workspace === 'docente' && activeSchool && canDocente && (
          <TeacherTerminal
            school={activeSchool}
            profile={profile}
            salons={salons}
            students={students}
            medicalSheets={medicalByStudentId}
            categories={categories}
            schedules={schedules}
            grades={grades}
            soundEnabled={profile.soundEnabled}
          />
        )}

        {workspace === 'portero' && activeSchool && canPortero && (
          <PorteroTerminal
            school={activeSchool}
            profile={profile}
            students={students}
            todayAttendance={attendance}
            soundEnabled={profile.soundEnabled}
          />
        )}
      </main>

      <footer className="border-t border-[var(--ve-border)] bg-[var(--ve-surface)] mt-12 print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--ve-text-muted)]">
          <span>© 2026 VínculoEscolar · Protección LOPNNA Venezuela</span>
          <div className="flex flex-wrap items-center gap-4 font-semibold">
            <button
              type="button"
              onClick={() => openLegalModal('lopnna')}
              className="inline-flex items-center gap-1 hover:text-[var(--ve-text)] cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Privacidad LOPNNA
            </button>
            <button
              type="button"
              onClick={() => openLegalModal('terminos')}
              className="inline-flex items-center gap-1 hover:text-[var(--ve-text)] cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" />
              Términos Legales
            </button>
            <button
              type="button"
              onClick={() => openLegalModal('copyright')}
              className="inline-flex items-center gap-1 hover:text-[var(--ve-text)] cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Copyright
            </button>
            <button
              type="button"
              onClick={() => setManualsOpen(true)}
              className="inline-flex items-center gap-1 hover:text-[var(--ve-text)] cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Manuales
            </button>
          </div>
        </div>
      </footer>

      <OfflineIndicator onSyncNow={() => void flushOfflineQueue(activeSchool?.id)} />

      <ShareAppModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        schoolCode={activeSchool?.schoolCode}
        schoolName={activeSchool?.name}
      />

      <LegalAndLopnnaModal
        open={legalModalOpen}
        initialTab={legalModalTab}
        onClose={() => setLegalModalOpen(false)}
      />

      <UserManualsModal
        open={manualsOpen}
        initialRole={
          workspace === 'docente'
            ? 'docente'
            : workspace === 'portero'
            ? 'portero'
            : workspace === 'representante'
            ? 'padre'
            : 'directivo'
        }
        onClose={() => setManualsOpen(false)}
      />

      {canDirectivo && (
        <SupportCenterModal
          open={supportOpen}
          onClose={() => setSupportOpen(false)}
          userUid={user.uid}
          userEmail={user.email || profile.email}
          userName={profile.displayName}
          roleContext={staffMember?.role || workspace}
          schoolCode={activeSchool?.schoolCode}
        />
      )}

      {showStaffJoinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleJoinAsStaff}
            className="w-full max-w-md rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-4"
          >
            <h3 className="text-lg font-extrabold">Entrar a Plantel como Docente / Portero</h3>
            <p className="text-xs text-[var(--ve-text-muted)]">
              Si la Dirección te pre-autorizó con tu correo Gmail (<span className="font-bold">{user.email}</span>), se activa automáticamente al ingresar; también puedes usar tu UID (<span className="font-mono-tabular font-bold">{user.uid}</span>) junto al código del plantel.
            </p>
            {staffJoinError && <p className="text-xs font-semibold text-red-600">{staffJoinError}</p>}
            <input
              required
              value={staffJoinCode}
              onChange={(e) => setStaffJoinCode(e.target.value.toUpperCase())}
              placeholder="Código del plantel (Ej: VE-CCS-001)"
              className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2.5 text-sm font-mono-tabular"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowStaffJoinModal(false)}
                className="rounded-xl border border-[var(--ve-border)] px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[var(--ve-primary)] px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Conectar al Plantel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainAppContent />
    </ErrorBoundary>
  );
}
