(() => {
  // Data karyawan (contoh)
  const EMP = [
    { id: "K01", name: "Alya Putri" },
    { id: "K02", name: "Bima Pratama" },
    { id: "K03", name: "Citra Lestari" },
    { id: "K04", name: "Damar Rizky" },
    { id: "K05", name: "Eka Rahman" },
    { id: "K06", name: "Fina Azzahra" },
  ];

  // Elemen
  const dateLabel = document.getElementById("dateLabel");
  const timeLabel = document.getElementById("timeLabel");
  const datePick = document.getElementById("datePick");
  const shiftPick = document.getElementById("shiftPick");
  const namePick = document.getElementById("namePick");
  const searchBox = document.getElementById("searchBox");

  const statusPills = document.getElementById("statusPills");
  const timeFields = document.getElementById("timeFields");
  const inTime = document.getElementById("inTime");
  const outTime = document.getElementById("outTime");
  const note = document.getElementById("note");

  const btnSave = document.getElementById("btnSave");
  const btnExport = document.getElementById("btnExport");
  const btnClear = document.getElementById("btnClear");

  const listBox = document.getElementById("listBox");
  const countLabel = document.getElementById("countLabel");
  const summaryGrid = document.getElementById("summaryGrid");
  const noticeBox = document.getElementById("noticeBox");

  // Init pilihan nama
  namePick.innerHTML = EMP.map(
    (e) => `<option value="${e.id}">${e.name}</option>`
  ).join("");

  // Init tanggal default: hari ini
  const todayISO = isoDate(new Date());
  datePick.value = todayISO;

  // Jam default: sekarang (dibulatkan)
  fillNowTime();

  // Jam header realtime
  tickHeader();
  setInterval(tickHeader, 1000);

  // Render awal
  renderAll();

  // Status logic
  let activeStatus = "HADIR";
  updateStatusUI();

  statusPills.addEventListener("click", (e) => {
    const pill = e.target.closest(".pill");
    if (!pill) return;
    activeStatus = pill.dataset.k;
    [...statusPills.querySelectorAll(".pill")].forEach((p) =>
      p.classList.toggle("active", p.dataset.k === activeStatus)
    );
    updateStatusUI();
  });

  // Cari cepat: ketik -> pilih nama terdekat
  searchBox.addEventListener("input", () => {
    const q = searchBox.value.trim().toLowerCase();
    if (!q) return;
    const hit = EMP.find((x) => x.name.toLowerCase().includes(q));
    if (hit) namePick.value = hit.id;
  });

  // Ubah tanggal/shift -> render daftar sesuai filter
  datePick.addEventListener("change", renderAll);
  shiftPick.addEventListener("change", renderAll);

  // Save
  btnSave.addEventListener("click", () => {
    const day = datePick.value || todayISO;
    const shift = shiftPick.value;
    const empId = namePick.value;
    const emp = EMP.find((x) => x.id === empId);
    if (!emp) return;

    const status = activeStatus;
    const record = {
      id: uid(),
      day,
      shift,
      empId: emp.id,
      empName: emp.name,
      status,
      inTime:
        status === "HADIR" || status === "TELAT" ? inTime.value || "" : "",
      outTime:
        status === "HADIR" || status === "TELAT" ? outTime.value || "" : "",
      note: (note.value || "").trim(),
      createdAt: new Date().toISOString(),
    };

    const all = readAll();
    // Aturan: 1 orang 1 shift 1 hari = update (replace) biar rapi
    const idx = all.findIndex(
      (r) => r.day === day && r.shift === shift && r.empId === emp.id
    );
    if (idx >= 0) all[idx] = record;
    else all.unshift(record);
    writeAll(all);

    // Reset input cepat
    note.value = "";
    outTime.value = "";
    if (status === "HADIR" || status === "TELAT") fillNowTime();

    renderAll();
  });

  // Export
  btnExport.addEventListener("click", () => {
    const day = datePick.value || todayISO;
    const shift = shiftPick.value;
    const rows = readAll().filter((r) => r.day === day && r.shift === shift);

    const header = [
      "tanggal",
      "shift",
      "employee_id",
      "employee_name",
      "status",
      "jam_masuk",
      "jam_pulang",
      "catatan",
    ];
    const csvLines = [header.join(",")];

    rows.forEach((r) => {
      csvLines.push(
        [
          r.day,
          r.shift,
          r.empId,
          r.empName,
          labelStatus(r.status),
          r.inTime || "",
          r.outTime || "",
          r.note || "",
        ]
          .map(csvCell)
          .join(",")
      );
    });

    const blob = new Blob([csvLines.join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kehadiran_${day}_${shift}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });

  // Clear by date+shift
  btnClear.addEventListener("click", () => {
    const day = datePick.value || todayISO;
    const shift = shiftPick.value;
    const keep = readAll().filter((r) => !(r.day === day && r.shift === shift));
    writeAll(keep);
    renderAll();
  });

  // Delete single
  listBox.addEventListener("click", (e) => {
    const del = e.target.closest("[data-del]");
    if (!del) return;
    const id = del.getAttribute("data-del");
    const all = readAll().filter((r) => r.id !== id);
    writeAll(all);
    renderAll();
  });

  // ========= Helpers =========

  function updateStatusUI() {
    const isTime = activeStatus === "HADIR" || activeStatus === "TELAT";
    timeFields.classList.toggle("hidden", !isTime);

    if (isTime) {
      noticeBox.textContent =
        "Status Hadir/Telat: jam masuk wajib (boleh edit), jam pulang opsional.";
      if (!inTime.value) fillNowTime();
    } else {
      noticeBox.textContent =
        "Status Izin/Sakit/Cuti: isi catatan bila perlu, lalu simpan.";
      inTime.value = "";
      outTime.value = "";
    }
  }

  function renderAll() {
    const day = datePick.value || todayISO;
    const shift = shiftPick.value;

    const filtered = readAll().filter(
      (r) => r.day === day && r.shift === shift
    );
    countLabel.textContent = String(filtered.length);

    renderSummary(filtered);
    renderList(filtered);
  }

  function renderSummary(rows) {
    const counts = { HADIR: 0, TELAT: 0, IZIN: 0, SAKIT: 0, CUTI: 0 };
    rows.forEach((r) => {
      if (counts[r.status] != null) counts[r.status]++;
    });

    summaryGrid.innerHTML = `
          ${stat("Hadir", counts.HADIR, "--d")}
          ${stat("Telat", counts.TELAT, "--b")}
          ${stat("Izin", counts.IZIN, "--a")}
          ${stat("Sakit", counts.SAKIT, "--c")}
          ${stat("Cuti", counts.CUTI, "--e")}
          ${stat("Total", rows.length, "--ink")}
        `;

    function stat(label, val, colorVar) {
      return `
            <div class="stat">
              <div class="k">${label}</div>
              <div class="v" style="color: var(${colorVar});">${val}</div>
            </div>
          `;
    }
  }

  function renderList(rows) {
    if (!rows.length) {
      listBox.innerHTML = `
            <div class="item">
              <div class="left">
                <div class="name" style="opacity:.75">Belum ada catatan.</div>
                <div class="sub">Pilih status, lalu simpan.</div>
              </div>
            </div>
          `;
      return;
    }

    listBox.innerHTML = rows
      .sort((a, b) => a.empName.localeCompare(b.empName))
      .map((r) => {
        const tag = statusTag(r.status);
        const timeText =
          r.status === "HADIR" || r.status === "TELAT"
            ? `${r.inTime || "—"} → ${r.outTime || "—"}`
            : "—";

        const noteText =
          r.note && r.note.trim() ? escapeHTML(r.note.trim()) : "";

        return `
              <div class="item">
                <div class="left">
                  <div class="name">${escapeHTML(r.empName)}</div>
                  <div class="sub">
                    ${tag}
                    <span class="tag"><span class="dot" style="background:rgba(255,255,255,.35)"></span><span>${
                      r.shift
                    }</span></span>
                    <span class="tag"><span class="dot" style="background:rgba(255,255,255,.35)"></span><span>${timeText}</span></span>
                  </div>
                  ${
                    noteText
                      ? `<div class="sub" style="margin-top:2px">${escapeHTML(
                          noteText
                        )}</div>`
                      : ``
                  }
                </div>
                <div class="right">
                  <button class="iconbtn" data-del="${r.id}">hapus</button>
                </div>
              </div>
            `;
      })
      .join("");
  }

  function statusTag(k) {
    const map = {
      HADIR: ["Hadir", "var(--d)"],
      TELAT: ["Telat", "var(--b)"],
      IZIN: ["Izin", "var(--a)"],
      SAKIT: ["Sakit", "var(--c)"],
      CUTI: ["Cuti", "var(--e)"],
    };
    const [label, color] = map[k] || [k, "rgba(255,255,255,.55)"];
    return `<span class="tag"><span class="dot" style="background:${color}"></span><span>${label}</span></span>`;
  }

  function labelStatus(k) {
    if (k === "HADIR") return "Hadir";
    if (k === "TELAT") return "Telat";
    if (k === "IZIN") return "Izin";
    if (k === "SAKIT") return "Sakit";
    if (k === "CUTI") return "Cuti";
    return k;
  }

  function tickHeader() {
    const now = new Date();
    dateLabel.textContent = now.toLocaleDateString("id-ID", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "2-digit",
    });
    timeLabel.textContent = now.toLocaleTimeString("id-ID", {
      hour12: false,
    });
  }

  function fillNowTime() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    inTime.value = `${hh}:${mm}`;
  }

  function isoDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const da = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${da}`;
  }

  function uid() {
    if (crypto && crypto.randomUUID) return crypto.randomUUID();
    return (
      "id_" +
      Math.random().toString(16).slice(2) +
      "_" +
      Date.now().toString(16)
    );
  }

  function escapeHTML(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function csvCell(v) {
    const s = String(v ?? "");
    const escaped = s.replace(/"/g, '""');
    if (/[",\n]/.test(escaped)) return `"${escaped}"`;
    return escaped;
  }

  function storeKey() {
    return "kehadiran_harian_v2";
  }

  function readAll() {
    try {
      const raw = sessionStorage.getItem(storeKey());
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function writeAll(arr) {
    sessionStorage.setItem(storeKey(), JSON.stringify(arr));
  }
})();
