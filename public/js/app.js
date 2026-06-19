import { getMonthData, saveDayData, deleteMonthData } from './api.js';
import { formatPEN, parseNumber } from './calculations.js';
import { exportToExcel } from './exportExcel.js';
import { exportToPDF } from './exportPDF.js';

let currentYear = new Date().getFullYear();
let currentMonth = new Date().getMonth() + 1;
let monthData = { year: currentYear, month: currentMonth, days: [] };

// Exponer para HTML
window.exportToExcel = () => exportToExcel(currentYear, currentMonth, monthData.days);
window.exportToPDF = () => exportToPDF(currentYear, currentMonth, monthData.days);
window.exportJSON = async () => {
    try {
        const res = await fetch('/data/diario.json');
        if (!res.ok) return showToast('No se pudo descargar JSON', true);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `diario-backup-${new Date().toISOString().slice(0,10)}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        showToast('Backup JSON descargado');
    } catch (err) {
        showToast('Error al descargar JSON', true);
    }
};
window.deleteMonth = async () => {
    if (confirm(`¿Eliminar todos los datos de ${currentMonth}/${currentYear}?`)) {
        await deleteMonthData(currentYear, currentMonth);
        await loadMonth();
        showToast('Mes eliminado');
    }
};

document.addEventListener('DOMContentLoaded', async () => {
    // Cargar info de usuario
    try {
        const res = await fetch('/api/auth/check');
        const data = await res.json();
        if (!data.logged) return window.location.href = '/login.html';
        document.getElementById('userInfo').textContent = `👤 ${data.user.username}`;
    } catch(e) { window.location.href = '/login.html'; }

    const monthPicker = document.getElementById('monthPicker');
    monthPicker.value = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;
    monthPicker.addEventListener('change', (e) => {
        const [y, m] = e.target.value.split('-');
        currentYear = parseInt(y); currentMonth = parseInt(m);
        loadMonth();
    });

    generateTableStructure(); // Generar encabezados estáticos
    await loadMonth();
});

async function loadMonth() {
    try {
        monthData = await getMonthData(currentYear, currentMonth);
        if (!monthData.days) monthData.days = [];
        renderTableRows();
        recalculateAll();
    } catch (err) { console.error('Error loading:', err); }
}

// GENERACIÓN DINÁMICA DE ENCABEZADOS DE LA TABLA
function generateTableStructure() {
    const thead = document.getElementById('tableHead');
    thead.innerHTML = `
        <tr>
            <th rowspan="2">Fecha</th>
            <th colspan="2">ST1</th>
            <th colspan="2">ST2</th>
            <th colspan="2" class="col-total">Total Día</th>
            <th colspan="2" class="col-acum">Acumulado</th>
        </tr>
        <tr>
            <th class="col-cash">Efectivo</th>
            <th class="col-yape">Yape</th>
            <th class="col-cash">Efectivo</th>
            <th class="col-yape">Yape</th>
            <th class="col-cash col-total">Efectivo</th>
            <th class="col-yape col-total">Yape</th>
            <th class="col-cash col-acum">Efectivo</th>
            <th class="col-yape col-acum">Yape</th>
        </tr>
    `;
}

// GENERACIÓN DINÁMICA DE FILAS DE LA TABLA SEGÚN EL MES
function renderTableRows() {
    const tbody = document.getElementById('tableBody');
    tbody.innerHTML = '';
    const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();

    for (let i = 1; i <= daysInMonth; i++) {
        const dayObj = monthData.days.find(d => d.day === i);
        const st1Cash = dayObj?.st1?.cash || '';
        const st1Yape = dayObj?.st1?.yape || '';
        const st2Cash = dayObj?.st2?.cash || '';
        const st2Yape = dayObj?.st2?.yape || '';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="font-weight:bold; padding:10px;">${i}</td>
            <td><input type="number" step="0.01" data-day="${i}" data-tech="st1" data-type="cash" value="${st1Cash}" placeholder="0"></td>
            <td><input type="number" step="0.01" data-day="${i}" data-tech="st1" data-type="yape" value="${st1Yape}" placeholder="0"></td>
            <td><input type="number" step="0.01" data-day="${i}" data-tech="st2" data-type="cash" value="${st2Cash}" placeholder="0"></td>
            <td><input type="number" step="0.01" data-day="${i}" data-tech="st2" data-type="yape" value="${st2Yape}" placeholder="0"></td>
            <td id="total-cash-${i}" class="text-end">S/ 0.00</td>
            <td id="total-yape-${i}" class="text-end">S/ 0.00</td>
            <td id="acum-cash-${i}" class="text-end">S/ 0.00</td>
            <td id="acum-yape-${i}" class="text-end">S/ 0.00</td>
        `;
        tbody.appendChild(tr);
    }

    document.querySelectorAll('input[data-day]').forEach(input => {
        input.addEventListener('input', (e) => {
            const day = parseInt(e.target.dataset.day);
            const tech = e.target.dataset.tech;
            const type = e.target.dataset.type;
            handleInput(day, tech, type, e.target.value);
        });
        input.addEventListener('change', (e) => {
            handleSave(parseInt(e.target.dataset.day));
        });
    });
}

function handleInput(day, tech, type, value) {
    let dayObj = monthData.days.find(d => d.day === day);
    if (!dayObj) {
        dayObj = { day, st1: { cash: 0, yape: 0 }, st2: { cash: 0, yape: 0 } };
        monthData.days.push(dayObj);
        monthData.days.sort((a, b) => a.day - b.day);
    }
    dayObj[tech][type] = parseNumber(value);
    recalculateAll();
}

function recalculateAll() {
    let acumCash = 0, acumYape = 0;
    let prodSt1 = 0, prodSt2 = 0, totalCash = 0, totalYape = 0;
    const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();

    for (let i = 1; i <= daysInMonth; i++) {
        const dayObj = monthData.days.find(d => d.day === i);
        const st1Cash = dayObj?.st1?.cash || 0;
        const st1Yape = dayObj?.st1?.yape || 0;
        const st2Cash = dayObj?.st2?.cash || 0;
        const st2Yape = dayObj?.st2?.yape || 0;

        const dayTotalCash = st1Cash + st2Cash;
        const dayTotalYape = st1Yape + st2Yape;

        acumCash += dayTotalCash;
        acumYape += dayTotalYape;

        prodSt1 += st1Cash + st1Yape;
        prodSt2 += st2Cash + st2Yape;
        totalCash += dayTotalCash;
        totalYape += dayTotalYape;

        // Actualizar DOM de la fila
        const setText = (id, val) => { const el = document.getElementById(id); if(el) el.textContent = formatPEN(val); };
        setText(`total-cash-${i}`, dayTotalCash);
        setText(`total-yape-${i}`, dayTotalYape);
        setText(`acum-cash-${i}`, acumCash);
        setText(`acum-yape-${i}`, acumYape);
    }

    // Actualizar Dashboard
    document.getElementById('dash-prod-st1').textContent = formatPEN(prodSt1);
    document.getElementById('dash-prod-st2').textContent = formatPEN(prodSt2);
    document.getElementById('dash-total-cash').textContent = formatPEN(totalCash);
    document.getElementById('dash-total-yape').textContent = formatPEN(totalYape);
    document.getElementById('dash-total-general').textContent = formatPEN(totalCash + totalYape);
}

async function handleSave(day) {
    const dayObj = monthData.days.find(d => d.day === day);
    if (!dayObj) return;
    try {
        await saveDayData({
            year: currentYear, month: currentMonth, day: day,
            st1: dayObj.st1, st2: dayObj.st2
        });
        showToast(`Día ${day} guardado`);
    } catch (err) { showToast('Error al guardar', true); }
}

function showToast(msg, isError = false) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.style.backgroundColor = isError ? '#dc2626' : '#16a34a';
    toast.style.opacity = '1';
    setTimeout(() => { toast.style.opacity = '0'; }, 2000);
}