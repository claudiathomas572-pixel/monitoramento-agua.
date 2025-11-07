<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Monitoramento de Qualidade da Água</title>
  <link href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" rel="stylesheet">
  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
</head>
<body class="bg-gradient-to-b from-sky-50 to-white text-slate-800 font-sans min-h-screen">
  <div class="max-w-5xl mx-auto p-6">
    <header class="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6">
      <div>
        <h1 class="text-3xl font-bold">Monitoramento de Qualidade da Água</h1>
        <p class="text-sm text-slate-600">Projeto científico: Monitoramento por aplicativo — amostras em tempo real</p>
      </div>
      <button id="toggleMode" class="mt-3 sm:mt-0 px-3 py-1 rounded-lg bg-white shadow border hover:shadow-md">Usar Dados Reais</button>
    </header>

    <main class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <section class="lg:col-span-1 bg-white rounded-2xl p-4 shadow">
        <h2 class="font-semibold mb-3">Indicadores em tempo real</h2>
        <div id="indicators" class="grid gap-4"></div>

        <div class="mt-4">
          <h3 class="font-medium">Logs</h3>
          <ul id="logs" class="text-xs text-slate-600 mt-2 space-y-1">
            <li>Nenhum log ainda.</li>
          </ul>
        </div>
      </section>

      <section class="lg:col-span-2 bg-white rounded-2xl p-4 shadow">
        <h2 class="font-semibold mb-3">Histórico de Leituras</h2>
        <canvas id="chart" height="240"></canvas>
        <div class="mt-4 flex gap-3">
          <button id="exportCsv" class="px-3 py-1 rounded bg-sky-600 text-white hover:bg-sky-700">Exportar CSV</button>
          <button id="clearHistory" class="px-3 py-1 rounded bg-slate-100 border hover:bg-slate-200">Limpar Histórico</button>
        </div>
      </section>
    </main>

    <footer class="mt-6 text-sm text-slate-600">
      <p>Troque para <strong>Modo Real</strong> e conecte sensores (Arduino/ESP32) via WebSocket/REST enviando JSON: { ph, turbidity, temp }.</p>
    </footer>
  </div>

  <script>
    const ctx = document.getElementById('chart').getContext('2d');
    let mode = 'simulação';
    let data = [];
    let logs = [];
    const indicators = document.getElementById('indicators');
    const logList = document.getElementById('logs');

    const chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          { label: 'pH', borderColor: '#0ea5e9', data: [], fill: false },
          { label: 'Turbidez (NTU)', borderColor: '#f97316', data: [], fill: false },
          { label: 'Temperatura (°C)', borderColor: '#34d399', data: [], fill: false }
        ]
      },
      options: {
        scales: {
          x: { title: { display: true, text: 'Tempo' } },
          y: { title: { display: true, text: 'Valor' } }
        }
      }
    });

    function pushLog(text) {
      const ts = new Date().toLocaleTimeString();
      logs.unshift({ ts, text });
      logs = logs.slice(0, 10);
      logList.innerHTML = logs.map(l => `<li>[${l.ts}] ${l.text}</li>`).join('');
    }

    function simulateSensorData(prev) {
      const jitter = (v, amp) => Math.max(0, +(v + (Math.random() - 0.5) * amp).toFixed(2));
      return {
        ph: jitter(prev.ph || 7, 0.3),
        turbidity: jitter(prev.turbidity || 1, 0.6),
        temp: jitter(prev.temp || 25, 0.8)
      };
    }

    function updateIndicators(reading) {
      const items = [
        { title: 'pH', value: reading.ph, unit: 'pH', range: [6.5, 8.5] },
        { title: 'Turbidez', value: reading.turbidity, unit: 'NTU', range: [0, 5] },
        { title: 'Temperatura', value: reading.temp, unit: '°C', range: [20, 28] }
      ];
      indicators.innerHTML = items.map(i => {
        const status = getStatus(i.value, i.range);
        const color = statusColor(status);
        return `<div class='flex items-center justify-between p-3 rounded-lg border'>
          <div><div class='text-sm text-slate-500'>${i.title}</div>
          <div class='text-2xl font-semibold'>${i.value} <span class='text-sm'>${i.unit}</span></div></div>
          <div class='px-3 py-1 rounded-full text-xs font-medium ${color}'>${statusLabel(status)}</div>
        </div>`;
      }).join('');
    }

    function getStatus(value, [min, max]) {
      if (value >= min && value <= max) return 'ok';
      const margin = (max - min) * 0.2;
      if (value >= min - margin && value <= max + margin) return 'aviso';
      return 'ruim';
    }
    function statusColor(status) {
      return status === 'ok' ? 'bg-emerald-100 text-emerald-800' : status === 'aviso' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800';
    }
    function statusLabel(status) {
      return status === 'ok' ? 'OK' : status === 'aviso' ? 'AVISO' : 'RUIM';
    }

    function pushData(reading) {
      const time = new Date().toLocaleTimeString();
      data.push({ time, ...reading });
      if (data.length > 30) data.shift();
      chart.data.labels = data.map(d => d.time);
      chart.data.datasets[0].data = data.map(d => d.ph);
      chart.data.datasets[1].data = data.map(d => d.turbidity);
      chart.data.datasets[2].data = data.map(d => d.temp);
      chart.update();
      updateIndicators(reading);
    }

    setInterval(() => {
      if (mode === 'simulação') {
        const next = simulateSensorData(data[data.length - 1] || {});
        pushData(next);
      }
    }, 2000);

    document.getElementById('toggleMode').onclick = () => {
      if (mode === 'simulação') {
        mode = 'real';
        pushLog('Modo REAL ativado (aguardando conexão)');
        // Aqui poderia ser adicionado WebSocket ou REST para dados reais.
      } else {
        mode = 'simulação';
        pushLog('Modo SIMULAÇÃO ativado');
      }
      document.getElementById('toggleMode').innerText = mode === 'simulação' ? 'Usar Dados Reais' : 'Usar Simulação';
    };

    document.getElementById('clearHistory').onclick = () => {
      data = [];
      chart.data.labels = [];
      chart.data.datasets.forEach(ds => ds.data = []);
      chart.update();
      pushLog('Histórico limpo');
    };

    document.getElementById('exportCsv').onclick = () => {
      if (!data.length) return alert('Sem dados para exportar');
      const header = Object.keys(data[0]).join(',');
      const rows = data.map(r => Object.values(r).join(','));
      const csv = [header, ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sensores_agua.csv';
      a.click();
      URL.revokeObjectURL(url);
    };
  </script>
</body>
</html>
