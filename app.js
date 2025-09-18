(function(){
  const $ = s => document.querySelector(s);
  const $$ = s => document.querySelectorAll(s);
  const LS_KEY = 'contabilita_smart_v4';

  let data = JSON.parse(localStorage.getItem(LS_KEY) || '{"vendite":[],"spese":[]}');

  function salva() {
    localStorage.setItem(LS_KEY, JSON.stringify(data));
    aggiorna();
  }

  function formatEuro(n) {
    return "€ " + n.toFixed(2).replace(".", ",");
  }

  function aggiungiRiga(tipo, obj) {
    const tbody = tipo==='v' ? $('#tableVendite tbody') : $('#tableSpese tbody');
    const tr = document.createElement('tr');
    const ivaImporto = obj.netto * obj.iva / 100;
    const totale = obj.netto + ivaImporto;
    tr.innerHTML = `
      <td>${obj.data}</td>
      <td>${obj.cat}</td>
      <td>${obj.desc}</td>
      <td>${obj.netto.toFixed(2)}</td>
      <td>${obj.iva}</td>
      <td>${ivaImporto.toFixed(2)}</td>
      <td>${totale.toFixed(2)}</td>
      <td><button class="del">✕</button></td>
    `;
    tr.querySelector('.del').onclick = () => {
      data[tipo==='v'?'vendite':'spese'].splice(tr.rowIndex-1,1);
      salva();
    };
    tbody.appendChild(tr);
  }

  function aggiorna() {
    $('#tableVendite tbody').innerHTML='';
    $('#tableSpese tbody').innerHTML='';
    let vNetto=0,vIva=0,sNetto=0,sIva=0;
    data.vendite.forEach(v=>{
      vNetto+=v.netto;
      vIva+=v.netto*v.iva/100;
      aggiungiRiga('v',v);
    });
    data.spese.forEach(s=>{
      sNetto+=s.netto;
      sIva+=s.netto*s.iva/100;
      aggiungiRiga('s',s);
    });
    $('#v-netto-sum').textContent=formatEuro(vNetto);
    $('#v-iva-sum').textContent=formatEuro(vIva);
    $('#s-netto-sum').textContent=formatEuro(sNetto);
    $('#s-iva-sum').textContent=formatEuro(sIva);
    $('#utile').textContent=formatEuro(vNetto - sNetto);
    $('#iva-versare').textContent=formatEuro(vIva - sIva);
    $('#saldo').textContent=formatEuro((vNetto+vIva)-(sNetto+sIva));
    disegnaGrafici();
  }

  $('#formVendite').onsubmit = e=>{
    e.preventDefault();
    data.vendite.push({
      data: $('#v-data').value,
      cat: $('#v-cat').value,
      desc: $('#v-desc').value,
      netto: parseFloat(eval($('#v-netto').value)),
      iva: parseFloat($('#v-iva').value)
    });
    salva(); e.target.reset();
  };

  $('#formSpese').onsubmit = e=>{
    e.preventDefault();
    data.spese.push({
      data: $('#s-data').value,
      cat: $('#s-cat').value,
      desc: $('#s-desc').value,
      netto: parseFloat(eval($('#s-netto').value)),
      iva: parseFloat($('#s-iva').value)
    });
    salva(); e.target.reset();
  };

  // Tabs
  $$('.tab-button').forEach(b=>b.onclick=()=>{
    $$('.tab-button').forEach(x=>x.classList.remove('active'));
    b.classList.add('active');
    $$('.tab').forEach(x=>x.classList.remove('active'));
    $('#'+b.dataset.tab).classList.add('active');
  });

  // Drawer
  $('#menuToggle').onclick=()=>{ $('#drawer').classList.add('open'); $('#scrim').classList.add('show'); };
  $('#drawerClose').onclick=()=>{ $('#drawer').classList.remove('open'); $('#scrim').classList.remove('show'); };
  $('#scrim').onclick=()=>{ $('#drawer').classList.remove('open'); $('#scrim').classList.remove('show'); };

  // Dark mode
  $('#darkToggle').onchange=e=>{
    document.body.classList.toggle('dark', e.target.checked);
  };

  // Backup
  $('#btnExport').onclick=()=>{
    const blob = new Blob([JSON.stringify(data)], {type:'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'backup.json';
    a.click();
  };
  $('#fileImport').onchange=e=>{
    const file = e.target.files[0];
    if (!file) return;
    const r = new FileReader();
    r.onload = ev => { data = JSON.parse(ev.target.result); salva(); };
    r.readAsText(file);
  };
  $('#btnReset').onclick=()=>{
    if(confirm('Cancellare tutti i dati?')){
      data={vendite:[],spese:[]};
      salva();
    }
  };

  let chartSaldo, chartWeek, chartMonth, chartYear;
  function disegnaGrafici(){
    const ctx1 = $('#chartSaldo');
    const ctx2 = $('#chartWeek');
    const ctx3 = $('#chartMonth');
    const ctx4 = $('#chartYear');
    [chartSaldo,chartWeek,chartMonth,chartYear].forEach(c=>c && c.destroy());
    const days = [], saldo = [];
    let cumul=0;
    [...data.vendite,...data.spese].sort((a,b)=>a.data.localeCompare(b.data)).forEach(d=>{
      cumul += (d.netto * (d.iva/100 +1)) * (data.vendite.includes(d)?1:-1);
      days.push(d.data); saldo.push(cumul);
    });
    chartSaldo = new Chart(ctx1,{type:'line',data:{labels:days,datasets:[{label:'Saldo',data:saldo,borderColor:'#1f6feb',fill:false}]}});
    function sommaPeriodo(array,period){
      const m={};
      array.forEach(d=>{
        const key=d.data.slice(0,period);
        m[key]=(m[key]||0)+d.netto*(1+d.iva/100);
      });
      return m;
    }
    const venditeW=sommaPeriodo(data.vendite,7), speseW=sommaPeriodo