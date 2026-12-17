import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { buildDefault52Categories, DEFAULT_SUBJECTS_SEED } from '../data/incidentCatalog';
import { db, handleFirestoreError, OperationType } from './firebase';
import { enqueueOfflineItem } from './offlineQueue';
import {
  buildWhatsAppLink,
  formatNowHHMM,
  formatTodayYYYYMMDD,
  generateLinkCode,
  generateSeedToken,
} from './timeAndFormat';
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
  SchoolDirectoryEntry,
  SchoolMember,
  StaffInvite,
  Student,
  Subject,
  SupportTicket,
  ThemePreference,
  UserProfile,
} from '../types/domain';

export async function getOrCreateUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  photoUrl?: string;
}): Promise<UserProfile> {
  const path = `users/${params.uid}`;
  try {
    const ref = doc(db, 'users', params.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const profile: UserProfile = {
      uid: params.uid,
      email: params.email,
      displayName: (params.displayName || params.email.split('@')[0] || 'Usuario').slice(0, 120),
      ...(params.photoUrl ? { photoUrl: params.photoUrl.slice(0, 500) } : {}),
      preferredRole: 'representante',
      themePreference: 'institucional',
      soundEnabled: true,
      notificationsEnabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'preferredRole'
      | 'activeSchoolId'
      | 'themePreference'
      | 'soundEnabled'
      | 'notificationsEnabled'
      | 'whatsappPhone'
      | 'cedula'
      | 'pinHash'
      | 'displayName'
    >
  > & { acceptLopnna?: boolean }
) {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const { acceptLopnna, ...rest } = updates;
    const payload: Record<string, unknown> = {
      ...rest,
      updatedAt: serverTimestamp(),
    };
    if (acceptLopnna) {
      payload.lopnnaAcceptedAt = serverTimestamp();
    }
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function lookupSchoolByCode(schoolCode: string): Promise<SchoolDirectoryEntry | null> {
  const cleanCode = schoolCode.trim().toUpperCase();
  if (!cleanCode) return null;
  const path = `schoolDirectory/${cleanCode}`;
  try {
    const snap = await getDoc(doc(db, 'schoolDirectory', cleanCode));
    if (!snap.exists()) return null;
    return snap.data() as SchoolDirectoryEntry;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchMyOwnedSchools(uid: string): Promise<School[]> {
  const path = 'schools';
  try {
    const q = query(collection(db, 'schools'), where('ownerUid', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<School, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchSchoolById(schoolId: string): Promise<School | null> {
  const path = `schools/${schoolId}`;
  try {
    const snap = await getDoc(doc(db, 'schools', schoolId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<School, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchMyStaffMembership(schoolId: string, uid: string): Promise<SchoolMember | null> {
  const path = `schools/${schoolId}/members/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'schools', schoolId, 'members', uid));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<SchoolMember, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createSchoolWithSeed(params: {
  ownerUid: string;
  ownerEmail: string;
  ownerName: string;
  schoolName: string;
  schoolCode: string;
  stateVe: string;
  level: School['level'];
  whatsapp?: string;
  includeDemoData: boolean;
}): Promise<string> {
  const cleanCode = params.schoolCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
  const schoolId = `col_${cleanCode.toLowerCase()}_${Date.now().toString(36)}`;
  const path = `schools/${schoolId}`;

  try {
    const batch = writeBatch(db);
    const schoolRef = doc(db, 'schools', schoolId);
    const memberRef = doc(db, 'schools', schoolId, 'members', params.ownerUid);
    const dirRef = doc(db, 'schoolDirectory', cleanCode);

    const schoolPayload: Omit<School, 'id'> = {
      schoolCode: cleanCode,
      name: params.schoolName.trim().slice(0, 180),
      level: params.level,
      stateVe: params.stateVe,
      whatsapp: (params.whatsapp || '+584140000000').slice(0, 25),
      email: params.ownerEmail.slice(0, 150),
      primaryColor: '#1A3A6B',
      secondaryColor: '#2E5FA3',
      ownerUid: params.ownerUid,
      incidentModuleEnabled: true,
      medicalModuleEnabled: true,
      gradesPhase: 1,
      globalToleranceMinutes: 10,
      whatsappEscalationMinutes: 3,
      notifyMorosoOnEntry: true,
      allowSelfRegisterParents: true,
      porteroQrUnknownRule: 'permitir_con_incidencia',
      porteroRestRule: 'alerta',
      porteroOutOfScheduleRule: 'alerta',
      porteroKioskMode: false,
      porteroAutoResetSec: 5,
      porteroSound: true,
      backupDailyTimeHHMM: '23:00',
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const memberPayload: Omit<SchoolMember, 'id'> = {
      uid: params.ownerUid,
      schoolId,
      email: params.ownerEmail,
      displayName: params.ownerName.slice(0, 140),
      role: 'directivo',
      specialty: 'Dirección General',
      whatsappPhone: (params.whatsapp || '').slice(0, 25),
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const dirPayload: SchoolDirectoryEntry = {
      schoolCode: cleanCode,
      schoolId,
      schoolName: schoolPayload.name,
      stateVe: params.stateVe,
      allowSelfRegister: true,
      active: true,
    };

    batch.set(schoolRef, schoolPayload);
    batch.set(memberRef, memberPayload);
    batch.set(dirRef, dirPayload);
    await batch.commit();

    // Seed 52 Incident Categories + 8 Subjects in a second batch
    const catBatch = writeBatch(db);
    const categories = buildDefault52Categories(schoolId);
    categories.forEach((cat) => {
      const catRef = doc(db, 'schools', schoolId, 'incidentCategories', cat.code);
      catBatch.set(catRef, cat);
    });

    const subjectIds: string[] = [];
    DEFAULT_SUBJECTS_SEED.forEach((sub, idx) => {
      const subId = `sub_${idx + 1}`;
      subjectIds.push(subId);
      catBatch.set(doc(db, 'schools', schoolId, 'subjects', subId), {
        schoolId,
        name: sub.name,
        shortCode: sub.shortCode,
        colorHex: sub.colorHex,
        teacherName: sub.teacherName,
        active: true,
        createdAt: serverTimestamp(),
      });
    });

    await catBatch.commit();

    if (params.includeDemoData) {
      await seedDemoDataForSchool({
        schoolId,
        schoolName: schoolPayload.name,
        actorUid: params.ownerUid,
        actorName: params.ownerName,
        ownerEmail: params.ownerEmail,
      });
    }

    await updateUserPreferences(params.ownerUid, {
      preferredRole: 'directivo',
      activeSchoolId: schoolId,
    });

    return schoolId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedDemoDataForSchool(params: {
  schoolId: string;
  schoolName: string;
  actorUid: string;
  actorName: string;
  ownerEmail: string;
}) {
  const { schoolId, schoolName, actorUid, actorName } = params;
  const path = `schools/${schoolId}/students`;
  try {
    const batch = writeBatch(db);
    const salonsData = [
      { id: 'sal_1a', grade: '1er Grado', section: 'A', shift: 'manana' as const, classroomName: 'Aula 101', guideTeacherName: 'Prof. Elena Rojas' },
      { id: 'sal_3b', grade: '3er Grado', section: 'B', shift: 'manana' as const, classroomName: 'Aula 104', guideTeacherName: 'Prof. Carlos Mendoza' },
      { id: 'sal_6a', grade: '6to Grado', section: 'A', shift: 'manana' as const, classroomName: 'Aula 202', guideTeacherName: 'Prof. Marisol Díaz' },
      { id: 'sal_3yr', grade: '3er Año', section: 'A', shift: 'tarde' as const, classroomName: 'Lab. Ciencias', guideTeacherName: 'Prof. Luis Herrera' },
    ];

    salonsData.forEach((s) => {
      batch.set(doc(db, 'schools', schoolId, 'salons', s.id), {
        schoolId,
        period: '2026-2027',
        grade: s.grade,
        section: s.section,
        shift: s.shift,
        classroomName: s.classroomName,
        guideTeacherName: s.guideTeacherName,
        active: true,
        createdAt: serverTimestamp(),
      });
    });

    const schedulesSeed = [
      { id: 'sch_1', salonId: 'sal_1a', subjectName: 'Castellano y Lectura', subjectColor: '#2E7D32', teacherName: 'Prof. Elena Rojas', classroomName: 'Aula 101', dayOfWeek: 1, startHHMM: '07:15', endHHMM: '08:00' },
      { id: 'sch_2', salonId: 'sal_1a', subjectName: 'Matemáticas', subjectColor: '#1A3A6B', teacherName: 'Prof. Carlos Mendoza', classroomName: 'Aula 101', dayOfWeek: 1, startHHMM: '08:00', endHHMM: '08:45' },
      { id: 'sch_1b', salonId: 'sal_1a', subjectName: 'Ciencias Naturales', subjectColor: '#0284C7', teacherName: 'Prof. Luis Herrera', classroomName: 'Aula 101', dayOfWeek: 2, startHHMM: '07:15', endHHMM: '08:00' },
      { id: 'sch_1c', salonId: 'sal_1a', subjectName: 'Inglés Básico', subjectColor: '#7C3AED', teacherName: 'Prof. Andrés Silva', classroomName: 'Aula 101', dayOfWeek: 3, startHHMM: '08:00', endHHMM: '08:45' },
      { id: 'sch_1d', salonId: 'sal_1a', subjectName: 'Educación Física', subjectColor: '#DC2626', teacherName: 'Prof. Javier Morales', classroomName: 'Cancha Principal', dayOfWeek: 4, startHHMM: '07:15', endHHMM: '08:30' },
      { id: 'sch_1e', salonId: 'sal_1a', subjectName: 'Artes Plásticas', subjectColor: '#B45309', teacherName: 'Prof. Marisol Díaz', classroomName: 'Aula 101', dayOfWeek: 5, startHHMM: '08:00', endHHMM: '09:00' },
      { id: 'sch_3', salonId: 'sal_3b', subjectName: 'Ciencias Naturales', subjectColor: '#0284C7', teacherName: 'Prof. Luis Herrera', classroomName: 'Lab. Ciencias', dayOfWeek: 1, startHHMM: '07:15', endHHMM: '08:15' },
      { id: 'sch_4', salonId: 'sal_6a', subjectName: 'Inglés', subjectColor: '#7C3AED', teacherName: 'Prof. Andrés Silva', classroomName: 'Aula 202', dayOfWeek: 2, startHHMM: '09:00', endHHMM: '09:45' },
      { id: 'sch_5', salonId: 'sal_3yr', subjectName: 'Historia de Venezuela', subjectColor: '#B45309', teacherName: 'Prof. Marisol Díaz', classroomName: 'Aula 205', dayOfWeek: 3, startHHMM: '13:30', endHHMM: '14:30' },
    ];
    schedulesSeed.forEach((sch) => {
      batch.set(doc(db, 'schools', schoolId, 'schedules', sch.id), {
        schoolId,
        ...sch,
        active: true,
        createdAt: serverTimestamp(),
      });
    });

    const demoStudents = [
      { id: 'alu_01', cedula: 'V-31456789', fn: 'Mateo', ln: 'González Rivas', salon: salonsData[0], fin: 'solvente' as const, acad: 'activo' as const, blood: 'O+', allergies: ['Penicilina', 'Maní'], cond: ['Asma leve'] },
      { id: 'alu_02', cedula: 'V-31882311', fn: 'Sofía', ln: 'Pérez Mendoza', salon: salonsData[0], fin: 'solvente' as const, acad: 'activo' as const, blood: 'A+', allergies: [], cond: [] },
      { id: 'alu_03', cedula: 'V-32104556', fn: 'Santiago', ln: 'Rodríguez Silva', salon: salonsData[0], fin: 'moroso' as const, acad: 'activo' as const, blood: 'B+', allergies: ['Ibuprofeno'], cond: [] },
      { id: 'alu_04', cedula: 'V-30991234', fn: 'Valentina', ln: 'López Castillo', salon: salonsData[1], fin: 'solvente' as const, acad: 'activo' as const, blood: 'O-', allergies: ['Picadura de abeja'], cond: ['Rinitis alérgica'] },
      { id: 'alu_05', cedula: 'V-30774123', fn: 'Sebastián', ln: 'Torres Vera', salon: salonsData[1], fin: 'pendiente' as const, acad: 'reposo' as const, blood: 'A-', allergies: [], cond: ['Epilepsia controlada'] },
      { id: 'alu_06', cedula: 'V-30551987', fn: 'Camila', ln: 'Díaz Navarro', salon: salonsData[1], fin: 'solvente' as const, acad: 'activo' as const, blood: 'AB+', allergies: ['Lactosa'], cond: [] },
      { id: 'alu_07', cedula: 'V-29884512', fn: 'Diego', ln: 'Ramírez Briceño', salon: salonsData[2], fin: 'solvente' as const, acad: 'activo' as const, blood: 'O+', allergies: [], cond: [] },
      { id: 'alu_08', cedula: 'V-29771105', fn: 'Isabella', ln: 'Moreno Quintero', salon: salonsData[2], fin: 'moroso' as const, acad: 'activo' as const, blood: 'A+', allergies: ['Sulfas'], cond: ['Asma'] },
      { id: 'alu_09', cedula: 'V-28991204', fn: 'Alejandro', ln: 'Hernández Gil', salon: salonsData[3], fin: 'solvente' as const, acad: 'activo' as const, blood: 'B-', allergies: [], cond: [] },
      { id: 'alu_10', cedula: 'V-28661422', fn: 'Lucía', ln: 'Fernández Blanco', salon: salonsData[3], fin: 'solvente' as const, acad: 'historico' as const, blood: 'O+', allergies: [], cond: [] },
    ];

    const today = formatTodayYYYYMMDD();
    const nowHHMM = formatNowHHMM();

    demoStudents.forEach((st, idx) => {
      const linkCode = `DEMO-${100 + idx}`;
      const isHist = st.acad === 'historico';
      batch.set(doc(db, 'schools', schoolId, 'students', st.id), {
        schoolId,
        cedulaEscolar: st.cedula,
        firstName: st.fn,
        lastName: st.ln,
        salonId: st.salon.id,
        gradeLabel: st.salon.grade,
        sectionLabel: st.salon.section,
        shift: st.salon.shift,
        qrSecretSeed: generateSeedToken(),
        qrVersion: 1,
        linkCode,
        academicStatus: st.acad,
        financialStatus: st.fin,
        attendanceRate: isHist ? 88 : 92 + (idx % 7),
        conductScore: 95 - (idx % 5),
        ...(isHist ? { exitDate: '2026-07-15', exitReason: 'Traslado familiar', exitDestination: 'U.E. Bolívar (Valencia)' } : {}),
        imageConsent: true,
        isDemo: true,
        authorizedParentUids: idx === 0 ? [actorUid] : [],
        authorizedParentEmails: idx === 0 ? [params.ownerEmail] : [],
        sectionHistory: [`2025-2026 · Grado anterior -> ${st.salon.grade} ${st.salon.section}`],
        extracurriculars: idx % 2 === 0 ? ['Ajedrez Escolar', 'Coral'] : ['Fútbol Sala'],
        extracurricularVisible: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'schools', schoolId, 'medicalSheets', st.id), {
        schoolId,
        studentId: st.id,
        bloodType: st.blood,
        allergies: st.allergies,
        conditions: st.cond,
        medications: st.cond.length > 0 ? ['Salbutamol inhalador (SOS)'] : [],
        pediatricianName: 'Dra. Carmen Urdaneta',
        pediatricianPhone: '+584142223344',
        insuranceName: 'Seguros Caracas',
        policyNumber: `POL-${202600 + idx}`,
        emergencyContactName: 'Abuela Elena Rivas',
        emergencyContactPhone: '+584129988776',
        allowFirstAid: true,
        allowHospitalTransfer: true,
        preferredClinic: 'Clínica El Ávila',
        visibleToTeachers: true,
        authorizedParentUids: idx === 0 ? [actorUid] : [],
        updatedAt: serverTimestamp(),
      });

      if (idx < 4) {
        batch.set(doc(db, 'schools', schoolId, 'payments', `pay_demo_${idx}`), {
          schoolId,
          studentId: st.id,
          studentName: `${st.fn} ${st.ln}`,
          concept: 'Mensualidad Escolar',
          monthYYYYMM: today.slice(0, 7),
          amountUsd: 65,
          amountBs: 2990,
          bcvRate: 46,
          dueDate: `${today.slice(0, 7)}-05`,
          status: st.fin === 'moroso' ? 'vencido' : st.fin === 'pendiente' ? 'pendiente' : 'pagado',
          ...(st.fin === 'solvente' ? { paidDate: today, method: 'Pago Móvil', reference: `PM-${8812 + idx}` } : {}),
          authorizedParentUids: idx === 0 ? [actorUid] : [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    // Also link student alu_01 to creator so creator can test Parent Portal immediately with real isolated record!
    batch.set(doc(db, 'parentLinks', `lnk_${schoolId}_alu_01_${actorUid}`), {
      schoolId,
      schoolName,
      studentId: 'alu_01',
      studentName: 'Mateo González Rivas',
      gradeSection: '1er Grado A',
      parentUid: actorUid,
      parentEmail: params.ownerEmail,
      parentName: actorName,
      relationship: 'padre',
      isPrimary: true,
      canPickup: true,
      receivesAlerts: true,
      status: 'activo',
      approvedByUid: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'schools', schoolId, 'parentAccess', actorUid), {
      schoolId,
      parentUid: actorUid,
      active: true,
      createdAt: serverTimestamp(),
    });

    // Seed sample announcement
    batch.set(doc(db, 'schools', schoolId, 'announcements', 'av_demo_1'), {
      schoolId,
      title: 'Reunión General de Representantes — Protocolo de Seguridad',
      body: 'Se convoca a todos los representantes este viernes a las 08:00 para entrega de carnets QR y actualización de fichas médicas.',
      kind: 'evento',
      scope: 'todo_colegio',
      eventDate: today,
      eventTimeHHMM: '08:00',
      requiresAck: true,
      ackUids: [],
      createdByUid: actorUid,
      createdByName: actorName,
      createdAt: serverTimestamp(),
    });

    // Sample entrance attendance
    batch.set(doc(db, 'schools', schoolId, 'attendance', 'att_demo_1'), {
      schoolId,
      studentId: 'alu_01',
      studentName: 'Mateo González Rivas',
      salonId: 'sal_1a',
      dateYYYYMMDD: today,
      timeHHMM: nowHHMM,
      eventType: 'entrada_plantel',
      source: 'portero_qr',
      recordedByUid: actorUid,
      recordedByName: actorName,
      observation: 'Ingreso puntual por puerta principal',
      offlineClientUuid: `demo-${Date.now()}`,
      authorizedParentUids: [actorUid],
      createdAt: serverTimestamp(),
    });

    // Sample grades for alu_01 so parent & teachers have immediate working boletín
    const demoGrades = [
      { id: 'grd_demo_1', subjectName: 'Matemáticas', lapso: '1er Lapso', evalTitle: 'Operaciones Combinadas', scaleType: 'literal_ae', literalScore: 'A', numericScore: 19, observation: 'Excelente dominio lógico y participación.' },
      { id: 'grd_demo_2', subjectName: 'Castellano', lapso: '1er Lapso', evalTitle: 'Comprensión Lectora', scaleType: 'literal_ae', literalScore: 'A', numericScore: 18, observation: 'Lectura fluida y buena ortografía.' },
      { id: 'grd_demo_3', subjectName: 'Ciencias Naturales', lapso: '1er Lapso', evalTitle: 'Proyecto Ecosistemas', scaleType: 'literal_ae', literalScore: 'B', numericScore: 17, observation: 'Buen trabajo experimental en equipo.' },
    ];
    demoGrades.forEach((g) => {
      batch.set(doc(db, 'schools', schoolId, 'grades', g.id), {
        schoolId,
        studentId: 'alu_01',
        studentName: 'Mateo González Rivas',
        salonId: 'sal_1a',
        subjectName: g.subjectName,
        lapso: g.lapso,
        evalTitle: g.evalTitle,
        scaleType: g.scaleType,
        numericScore: g.numericScore,
        literalScore: g.literalScore,
        observation: g.observation,
        recordedByUid: actorUid,
        recordedByName: actorName,
        dateYYYYMMDD: today,
        authorizedParentUids: [actorUid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function runMasterDemoCleanup(params: {
  schoolId: string;
  actorUid: string;
  actorName: string;
}): Promise<number> {
  const path = `schools/${params.schoolId}/students`;
  try {
    const q = query(
      collection(db, 'schools', params.schoolId, 'students'),
      where('isDemo', '==', true),
      limit(100)
    );
    const snap = await getDocs(q);
    if (snap.empty) return 0;

    const batch = writeBatch(db);
    snap.docs.forEach((d) => {
      batch.delete(d.ref);
    });
    const opRef = doc(collection(db, 'schools', params.schoolId, 'operations'));
    batch.set(opRef, {
      schoolId: params.schoolId,
      kind: 'auditoria',
      title: 'Limpieza Maestra de Datos Demo',
      status: 'completado',
      summary: `Se eliminaron ${snap.size} registros marcados como demo tras respaldo previo.`,
      actorUid: params.actorUid,
      actorName: params.actorName,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createOrUpdateSalon(schoolId: string, salon: Omit<Salon, 'id' | 'schoolId' | 'createdAt'>) {
  const path = `schools/${schoolId}/salons`;
  try {
    const ref = doc(collection(db, 'schools', schoolId, 'salons'));
    await setDoc(ref, {
      ...salon,
      schoolId,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createOrUpdateSubject(schoolId: string, subject: Omit<Subject, 'id' | 'schoolId' | 'createdAt'>, id?: string) {
  const path = `schools/${schoolId}/subjects`;
  try {
    const ref = id ? doc(db, 'schools', schoolId, 'subjects', id) : doc(collection(db, 'schools', schoolId, 'subjects'));
    if (id) {
      await updateDoc(ref, { ...subject });
      return id;
    }
    await setDoc(ref, {
      ...subject,
      schoolId,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createScheduleBlock(schoolId: string, block: Omit<ScheduleBlock, 'id' | 'schoolId' | 'createdAt'>) {
  const path = `schools/${schoolId}/schedules`;
  try {
    const ref = doc(collection(db, 'schools', schoolId, 'schedules'));
    await setDoc(ref, {
      ...block,
      schoolId,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteScheduleBlock(schoolId: string, scheduleId: string) {
  const path = `schools/${schoolId}/schedules/${scheduleId}`;
  try {
    await deleteDoc(doc(db, 'schools', schoolId, 'schedules', scheduleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createStudentRecord(
  schoolId: string,
  student: Omit<Student, 'id' | 'schoolId' | 'qrSecretSeed' | 'qrVersion' | 'linkCode' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = `schools/${schoolId}/students`;
  try {
    const ref = doc(collection(db, 'schools', schoolId, 'students'));
    await setDoc(ref, {
      ...student,
      schoolId,
      qrSecretSeed: generateSeedToken(),
      qrVersion: 1,
      linkCode: generateLinkCode(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudentRecord(schoolId: string, studentId: string, updates: Partial<Student>) {
  const path = `schools/${schoolId}/students/${studentId}`;
  try {
    await updateDoc(doc(db, 'schools', schoolId, 'students', studentId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertMedicalSheet(schoolId: string, studentId: string, sheet: Omit<MedicalSheet, 'schoolId' | 'studentId' | 'updatedAt'>) {
  const path = `schools/${schoolId}/medicalSheets/${studentId}`;
  try {
    await setDoc(
      doc(db, 'schools', schoolId, 'medicalSheets', studentId),
      {
        ...sheet,
        schoolId,
        studentId,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateMedicalSheetFields(
  schoolId: string,
  studentId: string,
  updates: Partial<
    Pick<
      MedicalSheet,
      | 'bloodType'
      | 'allergies'
      | 'conditions'
      | 'medications'
      | 'pediatricianName'
      | 'pediatricianPhone'
      | 'insuranceName'
      | 'policyNumber'
      | 'emergencyContactName'
      | 'emergencyContactPhone'
      | 'allowFirstAid'
      | 'allowHospitalTransfer'
      | 'preferredClinic'
      | 'visibleToTeachers'
    >
  >
) {
  const path = `schools/${schoolId}/medicalSheets/${studentId}`;
  try {
    await updateDoc(doc(db, 'schools', schoolId, 'medicalSheets', studentId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateIncidentCategory(schoolId: string, categoryId: string, updates: Partial<IncidentCategory>) {
  const path = `schools/${schoolId}/incidentCategories/${categoryId}`;
  try {
    await updateDoc(doc(db, 'schools', schoolId, 'incidentCategories', categoryId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createIncidentCategory(schoolId: string, category: Omit<IncidentCategory, 'id' | 'schoolId'>) {
  const path = `schools/${schoolId}/incidentCategories`;
  try {
    const ref = doc(collection(db, 'schools', schoolId, 'incidentCategories'));
    await setDoc(ref, {
      ...category,
      schoolId,
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function recordAttendanceEvent(params: {
  schoolId: string;
  student: Student;
  eventType: AttendanceRecord['eventType'];
  source: AttendanceRecord['source'];
  recordedByUid: string;
  recordedByName: string;
  subjectName?: string;
  observation?: string;
}): Promise<{ id: string; offlineQueued: boolean }> {
  const docId = `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `schools/${params.schoolId}/attendance/${docId}`;
  const payload = {
    schoolId: params.schoolId,
    studentId: params.student.id,
    studentName: `${params.student.firstName} ${params.student.lastName}`,
    salonId: params.student.salonId,
    dateYYYYMMDD: formatTodayYYYYMMDD(),
    timeHHMM: formatNowHHMM(),
    eventType: params.eventType,
    source: params.source,
    ...(params.subjectName ? { subjectName: params.subjectName.slice(0, 100) } : {}),
    recordedByUid: params.recordedByUid,
    recordedByName: params.recordedByName.slice(0, 120),
    ...(params.observation ? { observation: params.observation.slice(0, 300) } : {}),
    offlineClientUuid: `${params.student.id}-${Date.now()}`,
    authorizedParentUids: params.student.authorizedParentUids || [],
  };

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    enqueueOfflineItem({
      id: docId,
      kind: 'attendance',
      schoolId: params.schoolId,
      docId,
      payload,
      createdAtIso: new Date().toISOString(),
      attempts: 0,
    });
    return { id: docId, offlineQueued: true };
  }

  try {
    await setDoc(doc(db, 'schools', params.schoolId, 'attendance', docId), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return { id: docId, offlineQueued: false };
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('offline') || msg.includes('network') || msg.includes('unavailable')) {
      enqueueOfflineItem({
        id: docId,
        kind: 'attendance',
        schoolId: params.schoolId,
        docId,
        payload,
        createdAtIso: new Date().toISOString(),
        attempts: 0,
      });
      return { id: docId, offlineQueued: true };
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function dispatchAlertIncident(params: {
  schoolId: string;
  schoolName: string;
  schoolWhatsapp?: string;
  student: Student;
  category: IncidentCategory;
  reportedByUid: string;
  reportedByName: string;
  reportedByRole: string;
  classroomName?: string;
  description: string;
  medicalSnapshotShown: boolean;
  parentPhoneFallback?: string;
}): Promise<{ id: string; offlineQueued: boolean; whatsappUrl: string }> {
  const docId = `alr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `schools/${params.schoolId}/alerts/${docId}`;
  const timeHHMM = formatNowHHMM();
  const dateYYYYMMDD = formatTodayYYYYMMDD();
  const studentFull = `${params.student.firstName} ${params.student.lastName}`;
  const waText = `ALERTA ${params.schoolName}: ${studentFull} (${params.student.gradeLabel} ${params.student.sectionLabel}) - ${params.category.name} a las ${timeHHMM}. ${params.description || 'Comuníquese de inmediato con el plantel.'} Tel plantel: ${params.schoolWhatsapp || 'N/A'}`;
  const whatsappFallbackUrl = buildWhatsAppLink(params.parentPhoneFallback || params.schoolWhatsapp, waText).slice(0, 900);

  const payload = {
    schoolId: params.schoolId,
    studentId: params.student.id,
    studentName: studentFull.slice(0, 150),
    gradeSection: `${params.student.gradeLabel} ${params.student.sectionLabel}`.slice(0, 60),
    categoryId: params.category.id,
    categoryName: params.category.name.slice(0, 120),
    group: params.category.group,
    reportedByUid: params.reportedByUid,
    reportedByName: params.reportedByName.slice(0, 120),
    reportedByRole: params.reportedByRole.slice(0, 40),
    classroomName: (params.classroomName || 'Plantel').slice(0, 80),
    timeHHMM,
    dateYYYYMMDD,
    description: (params.description || params.category.name).slice(0, 600),
    soundLevel: params.category.soundLevel,
    requiresAck: params.category.requiresAck,
    notifyParent: params.category.notifyParent,
    whatsappFallbackUrl,
    status: 'abierta' as const,
    medicalSnapshotShown: params.medicalSnapshotShown,
    offlineClientUuid: `${params.student.id}-alert-${Date.now()}`,
    authorizedParentUids: params.student.authorizedParentUids || [],
  };

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    enqueueOfflineItem({
      id: docId,
      kind: 'alert',
      schoolId: params.schoolId,
      docId,
      payload,
      createdAtIso: new Date().toISOString(),
      attempts: 0,
    });
    return { id: docId, offlineQueued: true, whatsappUrl: whatsappFallbackUrl };
  }

  try {
    await setDoc(doc(db, 'schools', params.schoolId, 'alerts', docId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: docId, offlineQueued: false, whatsappUrl: whatsappFallbackUrl };
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('offline') || msg.includes('network') || msg.includes('unavailable')) {
      enqueueOfflineItem({
        id: docId,
        kind: 'alert',
        schoolId: params.schoolId,
        docId,
        payload,
        createdAtIso: new Date().toISOString(),
        attempts: 0,
      });
      return { id: docId, offlineQueued: true, whatsappUrl: whatsappFallbackUrl };
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function acknowledgeAlertAsParent(schoolId: string, alertId: string, parentUid: string, parentName: string) {
  const path = `schools/${schoolId}/alerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'schools', schoolId, 'alerts', alertId), {
      ackByUid: parentUid,
      ackByName: parentName.slice(0, 120),
      ackAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function escalateOrResolveAlert(
  schoolId: string,
  alertId: string,
  status: AlertIncident['status']
) {
  const path = `schools/${schoolId}/alerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'schools', schoolId, 'alerts', alertId), {
      status,
      ...(status === 'escalada' ? { escalatedAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function requestParentLinkByCode(params: {
  schoolId: string;
  schoolName: string;
  parentUid: string;
  parentEmail: string;
  parentName: string;
  parentPhone?: string;
  linkCode: string;
  studentNameHint: string;
  relationship: ParentLink['relationship'];
  legalDocNote?: string;
}) {
  const docId = `req_${params.schoolId}_${params.parentUid}_${Date.now().toString(36)}`;
  const path = `parentLinks/${docId}`;
  try {
    await setDoc(doc(db, 'parentLinks', docId), {
      schoolId: params.schoolId,
      schoolName: params.schoolName.slice(0, 180),
      studentId: 'pendiente_verificacion',
      studentName: params.studentNameHint.trim().slice(0, 150) || 'Por verificar',
      parentUid: params.parentUid,
      parentEmail: params.parentEmail,
      parentName: params.parentName.slice(0, 150),
      ...(params.parentPhone ? { parentPhone: params.parentPhone.slice(0, 25) } : {}),
      relationship: params.relationship,
      isPrimary: false,
      canPickup: false,
      receivesAlerts: true,
      status: 'pendiente',
      requestedLinkCode: params.linkCode.trim().toUpperCase().slice(0, 32),
      ...(params.legalDocNote ? { legalDocNote: params.legalDocNote.slice(0, 300) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function approveParentLinkRequest(params: {
  link: ParentLink;
  student: Student;
  approverUid: string;
  canPickup: boolean;
  isPrimary: boolean;
}) {
  const path = `parentLinks/${params.link.id}`;
  try {
    const batch = writeBatch(db);
    const parentUid = params.link.parentUid || '';
    const nextUids = Array.from(new Set([...(params.student.authorizedParentUids || []), ...(parentUid ? [parentUid] : [])])).slice(0, 6);
    const nextEmails = Array.from(new Set([...(params.student.authorizedParentEmails || []), params.link.parentEmail])).slice(0, 6);

    batch.update(doc(db, 'parentLinks', params.link.id), {
      studentId: params.student.id,
      studentName: `${params.student.firstName} ${params.student.lastName}`,
      gradeSection: `${params.student.gradeLabel} ${params.student.sectionLabel}`,
      canPickup: params.canPickup,
      isPrimary: params.isPrimary,
      status: 'activo',
      approvedByUid: params.approverUid,
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'schools', params.link.schoolId, 'students', params.student.id), {
      authorizedParentUids: nextUids,
      authorizedParentEmails: nextEmails,
      updatedAt: serverTimestamp(),
    });

    if (parentUid) {
      batch.set(doc(db, 'schools', params.link.schoolId, 'parentAccess', parentUid), {
        schoolId: params.link.schoolId,
        parentUid,
        active: true,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rejectParentLinkRequest(linkId: string, approverUid: string) {
  const path = `parentLinks/${linkId}`;
  try {
    await updateDoc(doc(db, 'parentLinks', linkId), {
      status: 'rechazado',
      approvedByUid: approverUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createPickupAuthorization(params: {
  schoolId: string;
  studentId: string;
  studentName: string;
  parentUid: string;
  parentName: string;
  code: string;
  authorizedPersonName: string;
  authorizedPersonCedula: string;
  relationship: string;
  reason?: string;
  authorizedParentUids: string[];
}) {
  const docId = `ret_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `schools/${params.schoolId}/pickups/${docId}`;
  try {
    await setDoc(doc(db, 'schools', params.schoolId, 'pickups', docId), {
      schoolId: params.schoolId,
      studentId: params.studentId,
      studentName: params.studentName.slice(0, 150),
      parentUid: params.parentUid,
      parentName: params.parentName.slice(0, 120),
      code: params.code,
      authorizedPersonName: params.authorizedPersonName.slice(0, 140),
      authorizedPersonCedula: params.authorizedPersonCedula.slice(0, 25),
      relationship: params.relationship.slice(0, 60),
      ...(params.reason ? { reason: params.reason.slice(0, 200) } : {}),
      validDate: formatTodayYYYYMMDD(),
      status: 'activa',
      authorizedParentUids: params.authorizedParentUids,
      createdAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function validateAndUsePickupCode(schoolId: string, code: string, validatorUid: string): Promise<PickupAuthorization | null> {
  const path = `schools/${schoolId}/pickups`;
  try {
    const cleanCode = code.trim().toUpperCase();
    const q = query(
      collection(db, 'schools', schoolId, 'pickups'),
      where('code', '==', cleanCode),
      where('status', '==', 'activa'),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const targetDoc = snap.docs[0];
    await updateDoc(targetDoc.ref, {
      status: 'usada',
      usedAt: serverTimestamp(),
      validatedByUid: validatorUid,
    });
    return { id: targetDoc.id, ...(targetDoc.data() as Omit<PickupAuthorization, 'id'>), status: 'usada' };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelPickupAuthorization(schoolId: string, pickupId: string) {
  const path = `schools/${schoolId}/pickups/${pickupId}`;
  try {
    await updateDoc(doc(db, 'schools', schoolId, 'pickups', pickupId), {
      status: 'cancelada',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function claimPendingParentInvites(params: {
  uid: string;
  email: string;
  displayName: string;
  whatsappPhone?: string;
}): Promise<ParentLink[]> {
  const path = 'parentLinks';
  try {
    const q = query(collection(db, 'parentLinks'), where('parentEmail', '==', params.email), limit(30));
    const snap = await getDocs(q);
    const results: ParentLink[] = [];
    for (const d of snap.docs) {
      const link = { id: d.id, ...(d.data() as Omit<ParentLink, 'id'>) };
      if (!link.parentUid || link.parentUid !== params.uid) {
        await updateDoc(d.ref, {
          parentUid: params.uid,
          parentName: params.displayName.slice(0, 150),
          ...(params.whatsappPhone ? { parentPhone: params.whatsappPhone.slice(0, 25) } : {}),
          updatedAt: serverTimestamp(),
        });
        link.parentUid = params.uid;
      }
      results.push(link);
    }
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createJustificationRequest(params: {
  schoolId: string;
  studentId: string;
  studentName: string;
  parentUid: string;
  parentName: string;
  type: JustificationTolerance['type'];
  reason: string;
  dateFrom: string;
  dateTo: string;
  toleranceMinutes: number;
  authorizedParentUids: string[];
}) {
  const path = `schools/${params.schoolId}/justifications`;
  try {
    const ref = doc(collection(db, 'schools', params.schoolId, 'justifications'));
    await setDoc(ref, {
      ...params,
      suppressParentAlert: true,
      status: 'pendiente',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function reviewJustification(
  schoolId: string,
  justId: string,
  status: 'aprobada' | 'rechazada',
  reviewerUid: string,
  reviewNote?: string
) {
  const path = `schools/${schoolId}/justifications/${justId}`;
  try {
    await updateDoc(doc(db, 'schools', schoolId, 'justifications', justId), {
      status,
      reviewedByUid: reviewerUid,
      ...(reviewNote ? { reviewNote: reviewNote.slice(0, 300) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addSchoolStaffMember(params: {
  schoolId: string;
  uid: string;
  email: string;
  displayName: string;
  role: SchoolMember['role'];
  specialty?: string;
  whatsappPhone?: string;
}) {
  const path = `schools/${params.schoolId}/members/${params.uid}`;
  try {
    await setDoc(doc(db, 'schools', params.schoolId, 'members', params.uid), {
      uid: params.uid.trim(),
      schoolId: params.schoolId,
      email: params.email.trim().slice(0, 150),
      displayName: params.displayName.trim().slice(0, 140),
      role: params.role,
      ...(params.specialty ? { specialty: params.specialty.slice(0, 100) } : {}),
      ...(params.whatsappPhone ? { whatsappPhone: params.whatsappPhone.slice(0, 25) } : {}),
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createAnnouncementEvent(
  schoolId: string,
  data: Omit<AnnouncementEvent, 'id' | 'schoolId' | 'ackUids' | 'createdAt'>
) {
  const path = `schools/${schoolId}/announcements`;
  try {
    const ref = doc(collection(db, 'schools', schoolId, 'announcements'));
    await setDoc(ref, {
      ...data,
      schoolId,
      ackUids: [],
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markAnnouncementAck(schoolId: string, announcementId: string, currentAckUids: string[], uid: string) {
  const path = `schools/${schoolId}/announcements/${announcementId}`;
  try {
    const next = Array.from(new Set([...currentAckUids, uid])).slice(0, 50);
    await updateDoc(doc(db, 'schools', schoolId, 'announcements', announcementId), {
      ackUids: next,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createOrUpdatePayment(
  schoolId: string,
  payment: Omit<PaymentRecord, 'id' | 'schoolId' | 'createdAt' | 'updatedAt'>,
  id?: string
) {
  const path = `schools/${schoolId}/payments`;
  try {
    if (id) {
      await updateDoc(doc(db, 'schools', schoolId, 'payments', id), {
        ...payment,
        updatedAt: serverTimestamp(),
      });
      return id;
    }
    const ref = doc(collection(db, 'schools', schoolId, 'payments'));
    await setDoc(ref, {
      ...payment,
      schoolId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createOperationEntry(schoolId: string, entry: Omit<OperationLog, 'id' | 'schoolId' | 'createdAt'>) {
  const path = `schools/${schoolId}/operations`;
  try {
    const ref = doc(collection(db, 'schools', schoolId, 'operations'));
    await setDoc(ref, {
      ...entry,
      schoolId,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSchoolConfig(schoolId: string, updates: Partial<School>) {
  const path = `schools/${schoolId}`;
  try {
    await updateDoc(doc(db, 'schools', schoolId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchSchoolSnapshotForBackup(schoolId: string) {
  const path = `schools/${schoolId}`;
  try {
    const [school, salons, subjects, students, categories] = await Promise.all([
      getDoc(doc(db, 'schools', schoolId)),
      getDocs(query(collection(db, 'schools', schoolId, 'salons'), limit(100))),
      getDocs(query(collection(db, 'schools', schoolId, 'subjects'), limit(100))),
      getDocs(query(collection(db, 'schools', schoolId, 'students'), orderBy('lastName'), limit(300))),
      getDocs(query(collection(db, 'schools', schoolId, 'incidentCategories'), limit(100))),
    ]);
    return {
      exportedAt: new Date().toISOString(),
      school: school.exists() ? school.data() : null,
      salons: salons.docs.map((d) => ({ id: d.id, ...d.data() })),
      subjects: subjects.docs.map((d) => ({ id: d.id, ...d.data() })),
      students: students.docs.map((d) => ({ id: d.id, ...d.data() })),
      incidentCategories: categories.docs.map((d) => ({ id: d.id, ...d.data() })),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function applyThemeToDocument(theme: ThemePreference) {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  html.classList.remove('dark', 'theme-institucional', 'theme-alto_contraste');
  if (theme === 'oscuro') {
    html.classList.add('dark');
  } else if (theme === 'institucional') {
    html.classList.add('theme-institucional');
  } else if (theme === 'alto_contraste') {
    html.classList.add('theme-alto_contraste');
  }
}

export async function deleteDemoPickupOrAnnouncement(schoolId: string, colName: 'announcements' | 'salons', id: string) {
  const path = `schools/${schoolId}/${colName}/${id}`;
  try {
    await deleteDoc(doc(db, 'schools', schoolId, colName, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveGradeRecord(
  schoolId: string,
  params: {
    student: Student;
    subjectName: string;
    lapso: GradeRecord['lapso'];
    evalTitle: string;
    scaleType: GradeRecord['scaleType'];
    numericScore?: number;
    literalScore?: GradeRecord['literalScore'];
    observation?: string;
    recordedByUid: string;
    recordedByName: string;
  }
): Promise<string> {
  const path = `schools/${schoolId}/grades`;
  try {
    const ref = doc(collection(db, 'schools', schoolId, 'grades'));
    await setDoc(ref, {
      schoolId,
      studentId: params.student.id,
      studentName: `${params.student.firstName} ${params.student.lastName}`.slice(0, 150),
      salonId: params.student.salonId,
      subjectName: params.subjectName.slice(0, 100),
      lapso: params.lapso,
      evalTitle: params.evalTitle.trim().slice(0, 120),
      scaleType: params.scaleType,
      ...(typeof params.numericScore === 'number' && !Number.isNaN(params.numericScore)
        ? { numericScore: Math.max(0, Math.min(20, params.numericScore)) }
        : {}),
      ...(params.literalScore ? { literalScore: params.literalScore } : {}),
      ...(params.observation?.trim() ? { observation: params.observation.trim().slice(0, 400) } : {}),
      recordedByUid: params.recordedByUid,
      recordedByName: params.recordedByName.slice(0, 120),
      dateYYYYMMDD: formatTodayYYYYMMDD(),
      authorizedParentUids: params.student.authorizedParentUids || [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGradeRecord(schoolId: string, gradeId: string) {
  const path = `schools/${schoolId}/grades/${gradeId}`;
  try {
    await deleteDoc(doc(db, 'schools', schoolId, 'grades', gradeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function inviteStaffByEmail(params: {
  school: School;
  staffEmail: string;
  displayName: string;
  role: SchoolMember['role'];
  specialty?: string;
  invitedByUid: string;
}): Promise<string> {
  const docId = `inv_${params.school.id}_${Date.now().toString(36)}`;
  const path = `staffInvites/${docId}`;
  try {
    await setDoc(doc(db, 'staffInvites', docId), {
      schoolId: params.school.id,
      schoolCode: params.school.schoolCode,
      schoolName: params.school.name.slice(0, 180),
      staffEmail: params.staffEmail.trim().toLowerCase().slice(0, 150),
      displayName: params.displayName.trim().slice(0, 140),
      role: params.role,
      ...(params.specialty?.trim() ? { specialty: params.specialty.trim().slice(0, 100) } : {}),
      status: 'pendiente',
      invitedByUid: params.invitedByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function revokeStaffInvite(inviteId: string) {
  const path = `staffInvites/${inviteId}`;
  try {
    await deleteDoc(doc(db, 'staffInvites', inviteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function claimPendingStaffInvites(params: {
  uid: string;
  email: string;
  displayName: string;
  whatsappPhone?: string;
}): Promise<string | undefined> {
  if (!params.email) return undefined;
  const path = 'staffInvites';
  try {
    const q = query(
      collection(db, 'staffInvites'),
      where('staffEmail', '==', params.email.trim().toLowerCase()),
      where('status', '==', 'pendiente'),
      limit(10)
    );
    const snap = await getDocs(q);
    if (snap.empty) return undefined;
    let firstClaimedSchoolId: string | undefined;
    for (const d of snap.docs) {
      const inv = d.data() as Omit<StaffInvite, 'id'>;
      const batch = writeBatch(db);
      batch.set(doc(db, 'schools', inv.schoolId, 'members', params.uid), {
        uid: params.uid,
        schoolId: inv.schoolId,
        email: params.email.trim().toLowerCase().slice(0, 150),
        displayName: (params.displayName || inv.displayName).slice(0, 140),
        role: inv.role,
        ...(inv.specialty ? { specialty: inv.specialty } : {}),
        ...(params.whatsappPhone ? { whatsappPhone: params.whatsappPhone.slice(0, 25) } : {}),
        inviteId: d.id,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(d.ref, {
        status: 'aceptada',
        acceptedUid: params.uid,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      if (!firstClaimedSchoolId) firstClaimedSchoolId = inv.schoolId;
    }
    return firstClaimedSchoolId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createSupportTicket(params: {
  senderUid: string;
  senderEmail: string;
  senderName: string;
  roleContext?: string;
  schoolCode?: string;
  category: SupportTicket['category'];
  subject: string;
  message: string;
}): Promise<string> {
  const path = 'supportTickets';
  try {
    const ref = doc(collection(db, 'supportTickets'));
    await setDoc(ref, {
      senderUid: params.senderUid,
      senderEmail: params.senderEmail,
      senderName: params.senderName.slice(0, 140),
      ...(params.roleContext ? { roleContext: params.roleContext.slice(0, 60) } : {}),
      ...(params.schoolCode ? { schoolCode: params.schoolCode.slice(0, 30) } : {}),
      category: params.category,
      subject: params.subject.trim().slice(0, 150),
      message: params.message.trim().slice(0, 1200),
      status: 'abierto',
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
