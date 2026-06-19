const XLSX = require('xlsx');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

// Handles pad.
function pad(value) {
  return String(value).padStart(2, '0');
}

// Formats date.
function formatDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

// Formats time.
function formatTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// Formats date time.
function formatDateTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  return `${formatDate(date)} ${formatTime(date)}`;
}

// Escapes csv.
function escapeCsv(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// Maps appointment row.
function mapAppointmentRow(item) {
  return {
    id: item.id,
    date: formatDate(item.start_time),
    start_time: formatTime(item.start_time),
    end_time: formatTime(item.end_time),
    status: item.status || '',
    property_title: item.property?.title || '',
    property_address: item.property?.address || '',
    client_name: [item.client?.first_name, item.client?.last_name].filter(Boolean).join(' '),
    client_email: item.client?.email || '',
    client_phone: item.client?.phone || '',
    agent_name: [item.agent?.first_name, item.agent?.last_name].filter(Boolean).join(' '),
    agent_email: item.agent?.email || '',
    agent_phone: item.agent?.phone || '',
    notes: item.notes || '',
    created_at: item.created_at ? formatDateTime(item.created_at) : '',
  };
}

// Builds appointments csv buffer.
function buildAppointmentsCsvBuffer(appointments) {
  const rows = appointments.map(mapAppointmentRow);

  const headers = [
    'Appointment ID',
    'Date',
    'Start Time',
    'End Time',
    'Status',
    'Property',
    'Property Address',
    'Client',
    'Client Email',
    'Client Phone',
    'Agent',
    'Agent Email',
    'Agent Phone',
    'Notes',
    'Created At',
  ];

  const csv = [
    headers.join(','),
    ...rows.map((row) =>
      [
        row.id,
        row.date,
        row.start_time,
        row.end_time,
        row.status,
        row.property_title,
        row.property_address,
        row.client_name,
        row.client_email,
        row.client_phone,
        row.agent_name,
        row.agent_email,
        row.agent_phone,
        row.notes,
        row.created_at,
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ].join('\n');

  return Buffer.from(csv, 'utf-8');
}

// Builds appointments xlsx buffer.
function buildAppointmentsXlsxBuffer(appointments) {
  const rows = appointments.map(mapAppointmentRow).map((row) => ({
    'Appointment ID': row.id,
    'Date': row.date,
    'Start Time': row.start_time,
    'End Time': row.end_time,
    'Status': row.status,
    'Property': row.property_title,
    'Property Address': row.property_address,
    'Client': row.client_name,
    'Client Email': row.client_email,
    'Client Phone': row.client_phone,
    'Agent': row.agent_name,
    'Agent Email': row.agent_email,
    'Agent Phone': row.agent_phone,
    'Notes': row.notes,
    'Created At': row.created_at,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();

  worksheet['!cols'] = [
    { wch: 22 },
    { wch: 14 },
    { wch: 12 },
    { wch: 12 },
    { wch: 14 },
    { wch: 30 },
    { wch: 35 },
    { wch: 24 },
    { wch: 28 },
    { wch: 18 },
    { wch: 24 },
    { wch: 28 },
    { wch: 18 },
    { wch: 35 },
    { wch: 20 },
  ];

  XLSX.utils.book_append_sheet(workbook, worksheet, 'Appointments');

  return XLSX.write(workbook, {
    type: 'buffer',
    bookType: 'xlsx',
  });
}

// Builds appointments pdf buffer.
async function buildAppointmentsPdfBuffer(appointments, meta = {}) {
  const pdfDoc = await PDFDocument.create();
  const pageSize = [842, 595];
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const rows = appointments.map(mapAppointmentRow);
  const chunkSize = 18;

  const title = 'Appointments Export';
  const subtitleParts = [];

  if (meta.from_date) subtitleParts.push(`From: ${formatDate(meta.from_date)}`);
  if (meta.to_date) subtitleParts.push(`To: ${formatDate(meta.to_date)}`);
  if (meta.status) subtitleParts.push(`Status: ${meta.status}`);
  if (meta.agent_label) subtitleParts.push(`Agent: ${meta.agent_label}`);

  const rowChunks = [];
  for (let i = 0; i < rows.length; i += chunkSize) {
    rowChunks.push(rows.slice(i, i + chunkSize));
  }

  if (rowChunks.length === 0) {
    rowChunks.push([]);
  }

  rowChunks.forEach((chunk, pageIndex) => {
    const page = pdfDoc.addPage(pageSize);
    const { width, height } = page.getSize();

    page.drawText(title, {
      x: 36,
      y: height - 36,
      size: 18,
      font: bold,
      color: rgb(0.12, 0.12, 0.12),
    });

    page.drawText(`Generated: ${formatDateTime(new Date())}`, {
      x: 36,
      y: height - 56,
      size: 9,
      font,
      color: rgb(0.35, 0.35, 0.35),
    });

    if (subtitleParts.length > 0) {
      page.drawText(subtitleParts.join(' | '), {
        x: 36,
        y: height - 72,
        size: 9,
        font,
        color: rgb(0.35, 0.35, 0.35),
      });
    }

    const headers = ['Date', 'Time', 'Status', 'Client', 'Agent', 'Property'];
    const columnsX = [36, 118, 190, 278, 400, 522];
    const headerY = height - 100;

    headers.forEach((header, index) => {
      page.drawText(header, {
        x: columnsX[index],
        y: headerY,
        size: 10,
        font: bold,
      });
    });

    let y = headerY - 18;

    chunk.forEach((row) => {
      const propertyCell = row.property_title
        ? `${row.property_title}${row.property_address ? ` - ${row.property_address}` : ''}`
        : '';

      page.drawText(row.date.slice(0, 10), {
        x: columnsX[0],
        y,
        size: 9,
        font,
      });

      page.drawText(`${row.start_time}-${row.end_time}`.slice(0, 11), {
        x: columnsX[1],
        y,
        size: 9,
        font,
      });

      page.drawText(row.status.slice(0, 12), {
        x: columnsX[2],
        y,
        size: 9,
        font,
      });

      page.drawText(row.client_name.slice(0, 20), {
        x: columnsX[3],
        y,
        size: 9,
        font,
      });

      page.drawText(row.agent_name.slice(0, 18), {
        x: columnsX[4],
        y,
        size: 9,
        font,
      });

      page.drawText(propertyCell.slice(0, 42), {
        x: columnsX[5],
        y,
        size: 9,
        font,
      });

      y -= 22;
    });

    page.drawText(`Page ${pageIndex + 1}/${rowChunks.length}`, {
      x: width - 90,
      y: 20,
      size: 9,
      font,
      color: rgb(0.4, 0.4, 0.4),
    });
  });

  return Buffer.from(await pdfDoc.save());
}

module.exports = {
  buildAppointmentsCsvBuffer,
  buildAppointmentsXlsxBuffer,
  buildAppointmentsPdfBuffer,
};