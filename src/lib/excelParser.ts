import * as XLSX from 'xlsx';
import { normalizeVenezuelanId } from './timeAndFormat';

export interface ExcelColumnMapping {
  cedula: string;
  firstName: string;
  lastName: string;
  grade: string;
  section: string;
  parentEmail: string;
  financialStatus: string;
}

export interface ParsedStudentRow {
  rowIndex: number;
  cedulaEscolar: string;
  firstName: string;
  lastName: string;
  gradeLabel: string;
  sectionLabel: string;
  parentEmail: string;
  financialStatus: 'solvente' | 'pendiente' | 'moroso';
  warnings: string[];
}

export function detectHeadersAndRows(buffer: ArrayBuffer): {
  headers: string[];
  rows: Record<string, string>[];
  autoMapping: ExcelColumnMapping;
} {
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });

  // Tolerant header detection: skip empty leading rows
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(rawMatrix.length, 10); i++) {
    const nonEmpty = (rawMatrix[i] || []).filter((c) => String(c || '').trim().length > 0);
    if (nonEmpty.length >= 2) {
      headerRowIdx = i;
      break;
    }
  }

  const headers = (rawMatrix[headerRowIdx] || []).map((h, i) => String(h || `Columna_${i + 1}`).trim());
  const rows: Record<string, string>[] = [];

  for (let r = headerRowIdx + 1; r < rawMatrix.length; r++) {
    const line = rawMatrix[r] || [];
    const hasData = line.some((cell) => String(cell || '').trim() !== '');
    if (!hasData) continue;
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = String(line[idx] ?? '').trim();
    });
    rows.push(obj);
  }

  const findHeader = (keywords: string[]) =>
    headers.find((h) => keywords.some((kw) => h.toLowerCase().includes(kw))) || '';

  const autoMapping: ExcelColumnMapping = {
    cedula: findHeader(['cedula', 'cédula', 'ci', 'documento', 'identidad']),
    firstName: findHeader(['nombre', 'nombres', 'alumno', 'estudiante']),
    lastName: findHeader(['apellido', 'apellidos']),
    grade: findHeader(['grado', 'año', 'anio', 'nivel']),
    section: findHeader(['seccion', 'sección', 'salon', 'salón', 'letra']),
    parentEmail: findHeader(['correo', 'email', 'representante', 'mail']),
    financialStatus: findHeader(['pago', 'solvencia', 'estado', 'estatus']),
  };

  return { headers, rows, autoMapping };
}

export function normalizeMappedRows(
  rows: Record<string, string>[],
  mapping: ExcelColumnMapping
): ParsedStudentRow[] {
  return rows.map((row, idx) => {
    const warnings: string[] = [];
    const rawCedula = row[mapping.cedula] || '';
    const cedulaEscolar = normalizeVenezuelanId(rawCedula) || `SC-${1000 + idx}`;
    if (!rawCedula) warnings.push('Cédula faltante (se generó código temporal)');

    let firstName = (row[mapping.firstName] || '').trim();
    let lastName = (row[mapping.lastName] || '').trim();
    if (!lastName && firstName.includes(' ')) {
      const parts = firstName.split(/\s+/);
      firstName = parts[0];
      lastName = parts.slice(1).join(' ');
    }
    if (!firstName) {
      firstName = 'Estudiante';
      warnings.push('Nombre vacío');
    }
    if (!lastName) lastName = 'Sin Apellido';

    const gradeLabel = (row[mapping.grade] || '1er Grado').trim();
    const sectionLabel = (row[mapping.section] || 'A').trim().toUpperCase().slice(0, 4) || 'A';
    const parentEmail = (row[mapping.parentEmail] || '').trim().toLowerCase();

    const rawFin = (row[mapping.financialStatus] || '').toLowerCase();
    let financialStatus: 'solvente' | 'pendiente' | 'moroso' = 'solvente';
    if (rawFin.includes('mor') || rawFin.includes('venc')) financialStatus = 'moroso';
    else if (rawFin.includes('pend') || rawFin.includes('debe')) financialStatus = 'pendiente';

    return {
      rowIndex: idx + 1,
      cedulaEscolar,
      firstName,
      lastName,
      gradeLabel,
      sectionLabel,
      parentEmail,
      financialStatus,
      warnings,
    };
  });
}

export function exportStudentsToExcel(students: Array<{
  cedulaEscolar: string;
  firstName: string;
  lastName: string;
  gradeLabel: string;
  sectionLabel: string;
  academicStatus: string;
  financialStatus: string;
  linkCode: string;
}>, schoolName: string) {
  const rows = students.map((s) => ({
    'Cédula Escolar': s.cedulaEscolar,
    Nombres: s.firstName,
    Apellidos: s.lastName,
    Grado: s.gradeLabel,
    Sección: s.sectionLabel,
    'Estado Académico': s.academicStatus,
    'Estado Administrativo': s.financialStatus,
    'Código Vínculo Familiar': s.linkCode,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Matrícula');
  XLSX.writeFile(wb, `VinculoEscolar_${schoolName.replace(/\s+/g, '_')}.xlsx`);
}
