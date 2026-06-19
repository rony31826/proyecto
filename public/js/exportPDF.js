import { formatPEN } from './calculations.js';

export function exportToPDF(year, month, days) {
    if (typeof window.jspdf === 'undefined') return alert('Librería jsPDF no cargada');
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('l', 'mm', 'a4');

    const daysInMonth = new Date(year, month, 0).getDate();
    let acumCash = 0, acumYape = 0;
    const head = [["Fecha", "ST1 Efect.", "ST1 Yape", "ST2 Efect.", "ST2 Yape", "Total Efect.", "Total Yape", "Acum. Efect.", "Acum. Yape"]];
    const body = [];

    for (let i = 1; i <= daysInMonth; i++) {
        const d = days.find(x => x.day === i);
        const st1Cash = d?.st1?.cash || 0, st1Yape = d?.st1?.yape || 0;
        const st2Cash = d?.st2?.cash || 0, st2Yape = d?.st2?.yape || 0;
        const totalCash = st1Cash + st2Cash, totalYape = st1Yape + st2Yape;
        acumCash += totalCash; acumYape += totalYape;
        body.push([i, formatPEN(st1Cash), formatPEN(st1Yape), formatPEN(st2Cash), formatPEN(st2Yape), formatPEN(totalCash), formatPEN(totalYape), formatPEN(acumCash), formatPEN(acumYape)]);
    }

    doc.text(`Ingresos Diarios - ${month}/${year}`, 14, 15);
    doc.autoTable({ head, body, startY: 20, theme: 'grid', headStyles: { fillColor: [30, 41, 59] }, styles: { fontSize: 8, cellPadding: 2 } });
    doc.save(`Ingresos_${year}_${month}.pdf`);
}