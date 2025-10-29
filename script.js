// ======= Константы =======
const SCALE_FACTOR = 40;  // пикселей на единицу координат
const MIN_BOUNDS = -15;
const MAX_BOUNDS = 15;
const MIN_PIXEL_STEP = 30;  // шаг для делений

let table1 = JSON.parse(localStorage.getItem("table1")) || [];
let table2 = JSON.parse(localStorage.getItem("table2")) || [];
let table3 = [];

// ======= Сохраняем данные в localStorage =======
function saveData() {
  localStorage.setItem("table1", JSON.stringify(table1));
  localStorage.setItem("table2", JSON.stringify(table2));
}

function createCell(row, key, editable, onChange) {
  const input = document.createElement("input");
  input.type = "number";
  input.value = row[key];
  input.onblur = () => {
    row[key] = parseFloat(input.value) || 0;
    if (onChange) onChange();
  };
  input.disabled = !editable;
  return input;
}

function createDeleteCell(data, index, num) {
  const btn = document.createElement("button");
  btn.textContent = "Delete";
  btn.onclick = () => {
    data.splice(index, 1);
    saveData();
    renderTable(num);
  };
  return btn;
}

// ======= Рендер таблицы по ее id =======
function renderTable(num) {
  const container = document.getElementById("table" + num);
  container.innerHTML = "";

  let data = num === 1 ? table1 : num === 2 ? table2 : table3;
  const editable = num !== 3;

  data.forEach((row, index) => {
    const rowDiv = document.createElement("div");
    rowDiv.className = "row";

    rowDiv.appendChild(createCell(row, "x", editable, saveData));
    rowDiv.appendChild(createCell(row, "y", editable, saveData));
    // Delete только для таблиц 1 и 2
    if (editable) {
      rowDiv.appendChild(createDeleteCell(data, index, num));
    }

    container.appendChild(rowDiv);
  });
}

function addRow(num) {
  const newRow = {x: 0, y: 0};
  const table = num === 1 ? table1 : table2;
  table.push(newRow);
  saveData();
  renderTable(num);
}

function calculate() {
  const minLen = Math.min(table1.length, table2.length);
  table3 = [];
  for (let i = 0; i < minLen; i++) {
    table3.push({
      x: (table1[i].x + table2[i].x) / 2,
      y: (table1[i].y + table2[i].y) / 2
    });
  }
  renderTable(3);
  drawGraphs();
}

function drawGraphs() {
  drawChart("chart1", table1);
  drawChart("chart2", table2);
  drawChart("chart3", table3);
}

// ======= Получение границ таблиц - для рисования разметки на графиках =======
function getTablesBounds() {
  const allPoints = [...table1, ...table2];

  // границы графика по умолчанию
  let minX = MIN_BOUNDS, maxX = MAX_BOUNDS;
  let minY = MIN_BOUNDS, maxY = MAX_BOUNDS;

  for (let i = 0; i < allPoints.length; i++) {
    const {x, y} = allPoints[i];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return {minX, maxX, minY, maxY};
}


// ======= Функция для вычисления оптимального зума =======
function calculateOptimalZoom(minX, maxX, minY, maxY, canvasWidth, canvasHeight) {
  const rangeX = maxX - minX;
  const rangeY = maxY - minY;

  const padding = 0.1; // отступы в процентах
  const targetWidth = canvasWidth * (1 - 2 * padding);
  const targetHeight = canvasHeight * (1 - 2 * padding);

  const zoomX = targetWidth / (rangeX * SCALE_FACTOR);
  const zoomY = targetHeight / (rangeY * SCALE_FACTOR);

  return Math.min(zoomX, zoomY, 1); // Берем меньший зум, чтобы график поместился по обеим осям (но не меньше 1)
}

// ======= Графики =======
function drawChart(canvasId, data) {
  const canvas = document.getElementById(canvasId);
  const ctx = canvas.getContext("2d");

  const {minX, maxX, minY, maxY} = getTablesBounds();

  let zoom = calculateOptimalZoom(minX, maxX, minY, maxY, canvas.width, canvas.height);
  let offsetX = 0, offsetY = 0;
  let isDragging = false, startX, startY;

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const w = canvas.width, h = canvas.height;
    const centerX = w / 2;
    const centerY = h / 2;

    // Оси
    ctx.strokeStyle = "#000";
    ctx.beginPath();
    ctx.moveTo(0, centerY + offsetY);
    ctx.lineTo(w, centerY + offsetY);
    ctx.moveTo(centerX + offsetX, 0);
    ctx.lineTo(centerX + offsetX, h);
    ctx.stroke();

    // Деления с динамическим шагом
    ctx.fillStyle = "#000";
    const pixelPerUnit = SCALE_FACTOR * zoom;
    const step = Math.max(1, Math.ceil(MIN_PIXEL_STEP / pixelPerUnit));

    // Деления по оси X
    for (let i = Math.floor(minX / step) * step; i <= maxX; i += step) {
      if (i === 0) continue;
      let x = centerX + offsetX + i * pixelPerUnit;
      if (x >= 0 && x <= w) {
        ctx.beginPath();
        ctx.moveTo(x, centerY + offsetY - 5);
        ctx.lineTo(x, centerY + offsetY + 5);
        ctx.stroke();
        ctx.fillText(i, x - 3, centerY + offsetY + 15);
      }
    }

    // Деления по оси Y
    for (let i = Math.floor(minY / step) * step; i <= maxY; i += step) {
      if (i === 0) continue;
      let y = centerY + offsetY - i * pixelPerUnit;
      if (y >= 0 && y <= h) {
        ctx.beginPath();
        ctx.moveTo(centerX + offsetX - 5, y);
        ctx.lineTo(centerX + offsetX + 5, y);
        ctx.stroke();
        ctx.fillText(i, centerX + offsetX + 8, y + 3);
      }
    }

    ctx.fillText("0", centerX + offsetX + 8, centerY + offsetY + 15);

    // Рисование графика
    ctx.strokeStyle = "red";
    ctx.beginPath();
    data.forEach((p, i) => {
      let x = centerX + offsetX + p.x * SCALE_FACTOR * zoom;
      let y = centerY + offsetY - p.y * SCALE_FACTOR * zoom;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  render();

  // Зум колесиком
  canvas.onwheel = e => {
    e.preventDefault();
    zoom *= e.deltaY < 0 ? 1.1 : 0.9;
    render();
  };

  // Перетаскивание
  canvas.onmousedown = e => {
    isDragging = true;
    startX = e.offsetX;
    startY = e.offsetY;
  };
  canvas.onmouseup = () => isDragging = false;
  canvas.onmouseleave = () => isDragging = false;
  canvas.onmousemove = e => {
    if (isDragging) {
      offsetX += e.offsetX - startX;
      offsetY += e.offsetY - startY;
      startX = e.offsetX;
      startY = e.offsetY;
      render();
    }
  };

  // Двойной клик для сброса к оптимальному зуму
  canvas.ondblclick = () => {
    zoom = calculateOptimalZoom(minX, maxX, minY, maxY, canvas.width, canvas.height);
    offsetX = 0;
    offsetY = 0;
    render();
  };
}

// ======= Запуск =======
renderTable(1);
renderTable(2);
renderTable(3);
drawGraphs();