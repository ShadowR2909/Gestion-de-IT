import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const ESTADO_LABELS = {
  PENDIENTE: 'Pendiente',
  EN_PROCESO: 'En Proceso',
  ESPERANDO_REPUESTO: 'Esperando Repuesto',
  FINALIZADO: 'Finalizado',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado',
};

export const generarComprobantePDF = (orden) => {
  const doc = new jsPDF();
  const fecha = new Date().toLocaleDateString('es-AR');

  // Encabezado
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 210, 40, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text('LICS SOLUCIONES', 15, 24);

  doc.setFontSize(10);
  doc.text('Servicio Técnico Especializado', 15, 32);
  doc.text(`Fecha: ${fecha}`, 160, 24);

  // Título de la Orden
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(14);
  doc.text(`ORDEN DE TRABAJO: ${orden.numero_orden || `#${orden.id}`}`, 15, 55);

  const equipoTexto = orden.equipo_detalle
    ? `${orden.equipo_detalle.tipo_equipo_nombre || 'Equipo'} - ${orden.equipo_detalle.marca} ${orden.equipo_detalle.modelo}${
        orden.equipo_detalle.numero_serie ? ` (S/N: ${orden.equipo_detalle.numero_serie})` : ''
      }`
    : 'No especificado';

  const filas = [
    ['Cliente', orden.cliente_nombre || 'N/A'],
    ['Teléfono', orden.cliente_telefono || 'N/A'],
    ['Equipo', equipoTexto],
    ['Problema Reportado', orden.problema_reportado || 'N/A'],
    ...(orden.diagnostico ? [['Diagnóstico', orden.diagnostico]] : []),
    ...(orden.trabajo_realizado ? [['Trabajo Realizado', orden.trabajo_realizado]] : []),
    ['Técnico Asignado', orden.tecnico_nombre || 'Sin asignar'],
    ['Estado Actual', ESTADO_LABELS[orden.estado] || orden.estado || 'N/A'],
    ['Mano de Obra', `$${orden.costo_mano_obra ?? 0}`],
    ['Repuestos', `$${orden.costo_repuestos ?? 0}`],
    ['Costo Total', `$${orden.costo_total ?? 0}`],
    ['Monto Pagado', `$${orden.monto_pagado ?? 0}`],
    ['Saldo Pendiente', `$${orden.saldo_pendiente ?? 0}`],
  ];

  autoTable(doc, {
    startY: 63,
    head: [['Campo', 'Detalle']],
    body: filas,
    theme: 'striped',
    headStyles: { fillColor: [37, 99, 235] },
    styles: { fontSize: 10, cellPadding: 3 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 55 } },
  });

  let currentY = (doc.lastAutoTable?.finalY || 140) + 10;

  // Tabla desglosada de repuestos si existen ítems
  if (orden.repuestos && orden.repuestos.length > 0) {
    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text('Detalle de Repuestos Utilizados', 15, currentY);

    autoTable(doc, {
      startY: currentY + 4,
      head: [['Descripción', 'Cant.', 'Precio Unit.', 'Subtotal']],
      body: orden.repuestos.map((r) => [
        r.descripcion,
        r.cantidad,
        `$${r.precio_unitario}`,
        `$${r.precio_total}`,
      ]),
      theme: 'grid',
      headStyles: { fillColor: [71, 85, 105] },
      styles: { fontSize: 9, cellPadding: 2.5 },
    });

    currentY = (doc.lastAutoTable?.finalY || currentY) + 12;
  } else {
    currentY += 8;
  }

  // Términos y Condiciones
  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  doc.text('Nota: El equipo debe ser retirado en un plazo máximo de 30 días.', 15, currentY);
  doc.text('Firma del Cliente: _______________________', 15, currentY + 18);

  doc.save(`Orden_${orden.numero_orden || orden.id}_LicsSoluciones.pdf`);
};