(function () {
  'use strict';

  var THEME_KEY = 'cs-theme';

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) {
      // Ignore storage failures in private browsing
    }
    var buttons = document.querySelectorAll('[data-theme-toggle]');
    buttons.forEach(function (btn) {
      var label = btn.querySelector('[data-theme-label]');
      if (label) {
        label.textContent = theme === 'dark' ? 'Light Mode' : 'Dark Mode';
      }
    });
    renderRadarCharts();
  }

  function initTheme() {
    var saved = 'dark';
    try {
      saved = localStorage.getItem(THEME_KEY) || 'dark';
    } catch (e) {
      saved = 'dark';
    }
    applyTheme(saved);
    document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var current = document.documentElement.getAttribute('data-theme') || 'dark';
        applyTheme(current === 'dark' ? 'light' : 'dark');
      });
    });
  }

  function initSidebarToggle() {
    var toggleBtn = document.getElementById('csSidebarToggle');
    var closeBtn = document.getElementById('csSidebarClose');
    var sidebar = document.getElementById('csSidebar');
    var backdrop = document.getElementById('csSidebarBackdrop');
    if (!toggleBtn || !sidebar || !backdrop) return;

    function close() {
      sidebar.classList.remove('open');
      backdrop.classList.remove('open');
    }

    toggleBtn.addEventListener('click', function () {
      sidebar.classList.toggle('open');
      backdrop.classList.toggle('open');
    });
    if (closeBtn) {
      closeBtn.addEventListener('click', close);
    }
    backdrop.addEventListener('click', close);
  }

  function getCsrfHeaders() {
    var tokenMeta = document.querySelector('meta[name="_csrf"]');
    var headerMeta = document.querySelector('meta[name="_csrf_header"]');
    var headers = { 'X-Requested-With': 'XMLHttpRequest' };
    if (tokenMeta && headerMeta && tokenMeta.content && headerMeta.content) {
      headers[headerMeta.content] = tokenMeta.content;
    }
    return headers;
  }

  function initNotifications() {
    var bellBtn = document.getElementById('csNotifBell');
    var menu = document.getElementById('csNotifMenu');
    var badge = document.getElementById('csNotifBadge');
    var list = document.getElementById('csNotifList');
    var markAllBtn = document.getElementById('csNotifMarkAll');
    if (!bellBtn || !menu) return;

    bellBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      menu.classList.toggle('d-none');
    });

    document.addEventListener('click', function (e) {
      if (!menu.contains(e.target) && !bellBtn.contains(e.target)) {
        menu.classList.add('d-none');
      }
    });

    function updateBadgeCount(count) {
      if (!badge) return;
      if (count <= 0) {
        badge.classList.add('d-none');
        badge.textContent = '0';
        if (list) {
          list.innerHTML = '<div class="p-4 text-center ox-text-muted small">All notifications read.</div>';
        }
      } else {
        badge.classList.remove('d-none');
        badge.textContent = String(count);
      }
    }

    document.querySelectorAll('.cs-notif-item').forEach(function (item) {
      item.addEventListener('click', function () {
        var id = item.getAttribute('data-id');
        var link = item.getAttribute('data-link');
        if (!id) return;
        fetch('/api/notifications/read?id=' + encodeURIComponent(id), {
          method: 'POST',
          headers: getCsrfHeaders()
        })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (data) {
            item.remove();
            if (data && typeof data.unreadCount === 'number') {
              updateBadgeCount(data.unreadCount);
            }
            if (link) {
              window.location.href = link;
            }
          })
          .catch(function () {
            if (link) window.location.href = link;
          });
      });
    });

    if (markAllBtn) {
      markAllBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        fetch('/api/notifications/read-all', {
          method: 'POST',
          headers: getCsrfHeaders()
        })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function () {
            updateBadgeCount(0);
          });
      });
    }
  }

  function renderRadarCharts() {
    var hosts = document.querySelectorAll('.cs-radar-host');
    if (!hosts.length) return;

    var styles = getComputedStyle(document.documentElement);
    var gridColor = styles.getPropertyValue('--radar-grid').trim() || 'rgba(255,255,255,0.14)';
    var labelColor = styles.getPropertyValue('--radar-label').trim() || '#E5E5E5';

    function escapeHtml(str) {
      return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    hosts.forEach(function (host) {
      var raw = host.getAttribute('data-radar') || '[]';
      var axes;
      try {
        axes = JSON.parse(raw);
      } catch (e) {
        axes = [];
      }
      if (!Array.isArray(axes) || axes.length < 3) {
        host.innerHTML = '<div class="py-5 text-center ox-text-muted small">Upload a resume or select a track to visualize skill compatibility.</div>';
        return;
      }

      var vw = 500;
      var vh = 350;
      var cx = vw / 2;
      var cy = vh / 2;
      var maxR = 100;
      var levels = 4;
      var count = axes.length;

      var showYou = true;
      var showTarget = true;
      var activeIdx = 0;

      function buildMarkup() {
        var svgParts = [];
        svgParts.push('<svg viewBox="0 0 ' + vw + ' ' + vh + '" class="cs-radar-svg w-100" role="img" aria-label="Interactive Skill Radar Compatibility Chart">');

        // Concentric polygon grid rings + 25/50/75/100 ring scale hints
        for (var l = 1; l <= levels; l++) {
          var r = (maxR * l) / levels;
          var pts = [];
          for (var i = 0; i < count; i++) {
            var ang = (Math.PI * 2 * i) / count - Math.PI / 2;
            pts.push((cx + r * Math.cos(ang)).toFixed(1) + ',' + (cy + r * Math.sin(ang)).toFixed(1));
          }
          svgParts.push('<polygon points="' + pts.join(' ') + '" fill="none" stroke="' + gridColor + '" stroke-width="1" />');
        }

        // Radial spokes + interactive labels
        for (var j = 0; j < count; j++) {
          var angle = (Math.PI * 2 * j) / count - Math.PI / 2;
          var xEnd = cx + maxR * Math.cos(angle);
          var yEnd = cy + maxR * Math.sin(angle);
          var isSel = (j === activeIdx);
          svgParts.push('<line class="cs-radar-spoke" data-axis="' + j + '" x1="' + cx + '" y1="' + cy + '" x2="' + xEnd.toFixed(1) + '" y2="' + yEnd.toFixed(1) + '" stroke="' + (isSel ? '#FFD500' : gridColor) + '" stroke-width="' + (isSel ? '1.8' : '1') + '" />');

          var lx = cx + (maxR + 24) * Math.cos(angle);
          var ly = cy + (maxR + 22) * Math.sin(angle);
          var anchor = Math.abs(Math.cos(angle)) < 0.25 ? 'middle' : (Math.cos(angle) > 0 ? 'start' : 'end');
          var labelText = escapeHtml(String(axes[j].skill || '').slice(0, 18));
          svgParts.push('<text class="cs-radar-axis-label" data-axis="' + j + '" x="' + lx.toFixed(1) + '" y="' + (ly + 4).toFixed(1) + '" text-anchor="' + anchor + '" fill="' + (isSel ? '#FFD500' : labelColor) + '" font-size="11.5" font-weight="' + (isSel ? '700' : '600') + '" font-family="Space Grotesk, sans-serif">' + labelText + '</text>');
        }

        // Target polygon (Yellow #FFD500)
        if (showTarget) {
          var targetPts = axes.map(function (a, idx) {
            var val = Math.max(10, Math.min(100, Number(a.targetLevel || 75))) / 100;
            var ang = (Math.PI * 2 * idx) / count - Math.PI / 2;
            return (cx + maxR * val * Math.cos(ang)).toFixed(1) + ',' + (cy + maxR * val * Math.sin(ang)).toFixed(1);
          });
          svgParts.push('<polygon points="' + targetPts.join(' ') + '" fill="rgba(255, 213, 0, 0.16)" stroke="#FFD500" stroke-width="2" />');
        }

        // Candidate polygon (Electric Blue #003CFF)
        if (showYou) {
          var yourPts = axes.map(function (a, idx) {
            var val = Math.max(8, Math.min(100, Number(a.yourLevel || 30))) / 100;
            var ang = (Math.PI * 2 * idx) / count - Math.PI / 2;
            return (cx + maxR * val * Math.cos(ang)).toFixed(1) + ',' + (cy + maxR * val * Math.sin(ang)).toFixed(1);
          });
          svgParts.push('<polygon points="' + yourPts.join(' ') + '" fill="rgba(0, 60, 255, 0.28)" stroke="#003CFF" stroke-width="2.2" />');
        }

        // Interactive vertex dots & large accessible hit targets
        for (var k = 0; k < count; k++) {
          var aVal = axes[k];
          var kAng = (Math.PI * 2 * k) / count - Math.PI / 2;
          var yPct = Math.max(8, Math.min(100, Number(aVal.yourLevel || 30)));
          var tPct = Math.max(10, Math.min(100, Number(aVal.targetLevel || 75)));
          var yX = cx + maxR * (yPct / 100) * Math.cos(kAng);
          var yY = cy + maxR * (yPct / 100) * Math.sin(kAng);
          var tX = cx + maxR * (tPct / 100) * Math.cos(kAng);
          var tY = cy + maxR * (tPct / 100) * Math.sin(kAng);
          var activeVertex = (k === activeIdx);

          if (showTarget) {
            svgParts.push('<circle cx="' + tX.toFixed(1) + '" cy="' + tY.toFixed(1) + '" r="' + (activeVertex ? '4.8' : '3') + '" fill="#FFD500" />');
          }
          if (showYou) {
            svgParts.push('<circle cx="' + yX.toFixed(1) + '" cy="' + yY.toFixed(1) + '" r="' + (activeVertex ? '5.5' : '3.5') + '" fill="#003CFF" stroke="#F5F3EB" stroke-width="' + (activeVertex ? '1.5' : '0.8') + '" />');
          }

          var hx = cx + maxR * 0.72 * Math.cos(kAng);
          var hy = cy + maxR * 0.72 * Math.sin(kAng);
          svgParts.push('<circle class="cs-radar-hit" data-axis="' + k + '" tabindex="0" role="button" aria-label="Inspect ' + escapeHtml(aVal.skill) + '" cx="' + hx.toFixed(1) + '" cy="' + hy.toFixed(1) + '" r="22" fill="transparent" />');
        }

        svgParts.push('</svg>');

        var cur = axes[activeIdx] || axes[0];
        var youNum = Math.round(Number(cur.yourLevel || 0));
        var targetNum = Math.round(Number(cur.targetLevel || 75));
        var diff = youNum - targetNum;
        var badgeClass = diff >= 0 ? 'ox-badge-green' : 'ox-badge-pink';
        var badgeLabel = diff >= 0 ? ('+' + diff + '% Ready') : (diff + '% Gap');

        var controlsHtml =
          '<div class="cs-radar-readout">' +
            '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2">' +
              '<div>' +
                '<span class="ox-kicker ox-text-muted me-2">AXIS DETAIL</span>' +
                '<strong class="small">' + escapeHtml(cur.skill) + '</strong>' +
              '</div>' +
              '<div class="d-flex align-items-center gap-2 small">' +
                '<span class="font-mono" style="color:#6b93ff;">You: <strong>' + youNum + '%</strong></span>' +
                '<span class="font-mono" style="color:#FFD500;">Target: <strong>' + targetNum + '%</strong></span>' +
                '<span class="ox-badge ' + badgeClass + '">' + badgeLabel + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2 pt-2 border-top" style="border-color:var(--border-subtle) !important;">' +
              '<div class="d-flex flex-wrap gap-1 cs-radar-pills">' +
                axes.map(function (ax, idx) {
                  return '<button type="button" class="cs-radar-pill ' + (idx === activeIdx ? 'active' : '') + '" data-axis="' + idx + '">' +
                    escapeHtml(ax.skill) + ' <span class="opacity-75">' + Math.round(Number(ax.yourLevel || 0)) + '%</span></button>';
                }).join('') +
              '</div>' +
              '<div class="d-flex gap-1">' +
                '<button type="button" class="ox-badge ' + (showYou ? 'ox-badge-blue' : '') + '" data-series="you" style="cursor:pointer;">You</button>' +
                '<button type="button" class="ox-badge ' + (showTarget ? 'ox-badge-yellow' : '') + '" data-series="target" style="cursor:pointer;">Target</button>' +
              '</div>' +
            '</div>' +
          '</div>';

        host.innerHTML = svgParts.join('') + controlsHtml;

        host.querySelectorAll('[data-axis]').forEach(function (el) {
          var idx = Number(el.getAttribute('data-axis'));
          el.addEventListener('pointerenter', function (e) {
            if (e.pointerType === 'mouse' && activeIdx !== idx) {
              activeIdx = idx;
              buildMarkup();
            }
          });
          el.addEventListener('click', function () {
            activeIdx = idx;
            buildMarkup();
          });
          el.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              activeIdx = idx;
              buildMarkup();
            }
          });
        });

        var youBtn = host.querySelector('[data-series="you"]');
        var targetBtn = host.querySelector('[data-series="target"]');
        if (youBtn) {
          youBtn.addEventListener('click', function () {
            if (showYou && !showTarget) return;
            showYou = !showYou;
            buildMarkup();
          });
        }
        if (targetBtn) {
          targetBtn.addEventListener('click', function () {
            if (showTarget && !showYou) return;
            showTarget = !showTarget;
            buildMarkup();
          });
        }
      }

      buildMarkup();
    });
  }

  function initIsometricHeroCore() {
    var visual = document.getElementById('csIsoHeroVisual');
    var orbitHost = document.getElementById('csIsoOrbitHost');
    var coreHost = document.getElementById('csIsoCoreHost');
    var connectorHost = document.getElementById('csIsoConnectorHost');
    var desktopCards = document.getElementById('csIsoDesktopCards');
    var mobileList = document.getElementById('csIsoMobileStages');
    var hitbox = document.getElementById('csIsoHitbox');
    var hintEl = document.getElementById('csIsoHint');
    var tiltLayer = document.getElementById('csIsoTiltLayer');
    var cardTiltLayer = document.getElementById('csIsoCardTiltLayer');
    if (!visual || !orbitHost || !coreHost) return;

    // Hero floor spotlight tracking
    var floorWrap = document.getElementById('heroFloorWrap');
    var floorSpot = document.getElementById('heroFloorSpot');
    var floorLit = document.getElementById('heroFloorLit');
    var heroSection = document.getElementById('top');
    if (floorWrap && floorSpot && floorLit && heroSection) {
      function syncFloorSize() {
        var r = heroSection.getBoundingClientRect();
        floorLit.style.width = r.width + 'px';
        floorLit.style.height = r.height + 'px';
      }
      syncFloorSize();
      window.addEventListener('resize', syncFloorSize);
      heroSection.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        var box = heroSection.getBoundingClientRect();
        var x = e.clientX - box.left - 170;
        var y = e.clientY - box.top - 170;
        floorSpot.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
        floorLit.style.transform = 'translate3d(' + (-x) + 'px,' + (-y) + 'px,0)';
        floorWrap.setAttribute('data-spot', 'on');
      });
      heroSection.addEventListener('pointerleave', function () {
        floorWrap.setAttribute('data-spot', 'off');
      });
    }

    var ISO_X = 0.866;
    var ISO_Y = 0.5;
    var CX = 500;
    var CY = 500;
    var RING_FLATTEN = 0.57;
    var RING_RX = [400, 530];

    var BASE = { half: 168, radius: 40, top: 475, depth: 34 };
    var SEAM_GAP = 9;
    var MID = { half: 151, radius: 36, top: BASE.top - SEAM_GAP - 28, depth: 28 };
    var CAP = { half: 101, radius: 28, top: MID.top - 14, depth: 14 };

    var PLATE_SLABS = [
      { half: BASE.half, radius: BASE.radius, top: BASE.top + 17, depth: 17 },
      { half: BASE.half, radius: BASE.radius, top: BASE.top, depth: 17 },
      MID,
      { half: CAP.half, radius: CAP.radius, top: CAP.top + 7, depth: 7 },
      { half: CAP.half, radius: CAP.radius, top: CAP.top, depth: 7 }
    ];

    var EXPLODE_GAP = 94;
    var AI_PLATE = 2;
    var AI_LIFT = 12;
    var TOP_PLATE_Y = 230;
    var SCALES = [0.63, 0.62, 0.70, 1.07, 1.06];
    var SKIRT = [0, 4, 0, 10, 10];
    var TARGET_TOPS = PLATE_SLABS.map(function (_, i) {
      return TOP_PLATE_Y + (PLATE_SLABS.length - 1 - i) * EXPLODE_GAP - (i === AI_PLATE ? AI_LIFT : 0);
    });
    var TRAVEL = PLATE_SLABS.map(function (s, i) { return TARGET_TOPS[i] - s.top; });

    var STAGES = [
      { title: 'Resume & Profile', items: ['PDF / DOCX', 'Education', 'Projects'], apps: ['PDFBox', 'POI', 'MySQL'], side: 'right', main: false },
      { title: 'Skill Extraction', items: ['Technical', 'Soft Skills', 'Certs'], apps: ['NLP', 'Schema', 'Regex'], side: 'left', main: false },
      { title: 'Career Shield AI', items: ['Job Matching', 'Skill Gaps', 'Score'], apps: ['Groq', '5-Axis', 'Deterministic'], side: 'right', main: true },
      { title: 'Learning Roadmap', items: ['Priorities', 'Courses', 'Sequence'], apps: ['Resources', 'Sprints', 'Hours'], side: 'left', main: false },
      { title: 'Career Outcomes', items: ['Top Matches', 'Applications', 'Offers'], apps: ['Tracker', 'Alerts', 'Shortlist'], side: 'right', main: false }
    ];

    var CARD_EDGE_LEFT = -2;
    var CARD_WIDTH_LEFT = 31;
    var CARD_EDGE_RIGHT = 0;
    var CARD_WIDTH_RIGHT = 29;

    function project(x, y, cx, cy) {
      return [cx + (x - y) * ISO_X, cy + (x + y) * ISO_Y];
    }

    function footprint(half, radius, steps) {
      var st = steps || 12;
      var r = Math.min(radius, half);
      var c = half - r;
      var corners = [[c, c, 0], [-c, c, 90], [-c, -c, 180], [c, -c, 270]];
      var pts = [];
      for (var k = 0; k < corners.length; k++) {
        var ox = corners[k][0], oy = corners[k][1], start = corners[k][2];
        for (var i = 0; i <= st; i++) {
          var a = ((start + (90 * i) / st) * Math.PI) / 180;
          pts.push([ox + r * Math.cos(a), oy + r * Math.sin(a)]);
        }
      }
      return pts;
    }

    function toPath(pts) {
      return 'M' + pts.map(function (p) { return p[0].toFixed(2) + ' ' + p[1].toFixed(2); }).join('L') + 'Z';
    }

    function topPath(slab, inset, cx, dy) {
      var ins = inset || 0;
      var c = cx || CX;
      var d = dy || 0;
      var half = slab.half - ins;
      var radius = Math.max(slab.radius - ins, 1);
      return toPath(footprint(half, radius).map(function (pt) { return project(pt[0], pt[1], c, slab.top + d); }));
    }

    function hull(points) {
      var pts = points.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
      function build(list) {
        var out = [];
        for (var i = 0; i < list.length; i++) {
          while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], list[i]) <= 0) out.pop();
          out.push(list[i]);
        }
        out.pop();
        return out;
      }
      return build(pts).concat(build(pts.slice().reverse()));
    }

    function bodyPath(slab, inset) {
      var ins = inset || 0;
      var outline = footprint(slab.half - ins, Math.max(slab.radius - ins, 1));
      var upper = outline.map(function (pt) { return project(pt[0], pt[1], CX, slab.top); });
      var lower = outline.map(function (pt) { return project(pt[0], pt[1], CX, slab.top + slab.depth); });
      return toPath(hull(upper.concat(lower)));
    }

    function facePoint(slab, side, u, v) {
      if (side === 'left') {
        var pL = project(-slab.half + 2 * slab.half * u, slab.half, CX, slab.top);
        return [pL[0], pL[1] + slab.depth * v];
      }
      var pR = project(slab.half, slab.half - 2 * slab.half * u, CX, slab.top);
      return [pR[0], pR[1] + slab.depth * v];
    }

    var FACE_MATRIX = {
      left: ISO_X + ' ' + ISO_Y + ' 0 1',
      right: ISO_X + ' ' + (-ISO_Y) + ' 0 1',
      top: ISO_X + ' ' + ISO_Y + ' ' + (-ISO_X) + ' ' + ISO_Y
    };

    function faceMarkSvg(slab, side, u, v, w, h, fill, glow) {
      var pt = facePoint(slab, side, u, v);
      var out = '<g transform="translate(' + pt[0].toFixed(2) + ' ' + pt[1].toFixed(2) + ') matrix(' + FACE_MATRIX[side] + ' 0 0)">';
      if (glow) {
        out += '<rect x="' + (-w / 2 - 2) + '" y="' + (-h / 2 - 3) + '" width="' + (w + 4) + '" height="' + (h + 6) + '" rx="' + h + '" fill="' + fill + '" filter="url(#cs-blur-sm)" opacity="0.85" />';
      }
      out += '<rect x="' + (-w / 2) + '" y="' + (-h / 2) + '" width="' + w + '" height="' + h + '" rx="' + (h / 2) + '" fill="' + fill + '" /></g>';
      return out;
    }

    function leavesSvg(fill, stroke) {
      var leaf = 'M11 0H19A3 3 0 0 1 22 3V11A11 11 0 0 1 11 22H3A3 3 0 0 1 0 19V11A11 11 0 0 1 11 0Z';
      return [0, 90, 180, 270].map(function (turn) {
        return '<path d="' + leaf + '" transform="rotate(' + turn + ') translate(-25 -25)" fill="' + fill + '"' +
          (stroke ? ' stroke="' + stroke + '" stroke-width="0.7"' : '') + ' />';
      }).join('');
    }

    function coreLogoSvg(x, y) {
      var sideFills = ['#8A6E00', '#A88700', '#C49F00', '#E0B800', '#FFD500'];
      var parts = ['<g>'];
      sideFills.forEach(function (f, k) {
        parts.push('<g transform="translate(' + x + ' ' + (y - k) + ') matrix(' + FACE_MATRIX.top + ' 0 0) scale(1.42)">' + leavesSvg(f) + '</g>');
      });
      parts.push('<g transform="translate(' + x + ' ' + (y - sideFills.length) + ') matrix(' + FACE_MATRIX.top + ' 0 0) scale(1.42)">' +
        leavesSvg('url(#cs-logo-top)', '#FFF29C') + '</g>');
      parts.push('</g>');
      return parts.join('');
    }

    function slabBodySvg(slab) {
      return '<g>' +
        '<path d="' + bodyPath(slab) + '" fill="url(#cs-side)" />' +
        '<path d="' + bodyPath(slab) + '" fill="url(#cs-side-shade)" />' +
        '<path d="' + bodyPath(slab) + '" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="1" />' +
      '</g>';
    }

    function slabTopSvg(slab, groove) {
      return '<g>' +
        '<path d="' + topPath(slab) + '" fill="url(#cs-bevel)" stroke="rgba(255,255,255,0.16)" stroke-width="1" />' +
        '<path d="' + topPath(slab, 4.5) + '" fill="url(#cs-top)" stroke="rgba(255,255,255,0.14)" stroke-width="1" />' +
        (groove ? '<path d="' + topPath(slab, groove) + '" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="1.2" />' : '') +
      '</g>';
    }

    function plateNumberSvg(slab, n, isMain) {
      var k = slab.half * 0.56;
      var pt = project(k, k, CX, slab.top);
      var plane = 'matrix(' + FACE_MATRIX.top + ' 0 0) rotate(-45)';
      var label = String(n).padStart(2, '0');
      return '<g transform="translate(' + pt[0].toFixed(2) + ' ' + pt[1].toFixed(2) + ')">' +
        '<text transform="' + plane + '" text-anchor="middle" dominant-baseline="central" font-size="25" font-weight="700" letter-spacing="2.5" fill="' +
        (isMain ? '#FFD500' : '#9AA0A6') + '">' + label + '</text></g>';
    }

    function ringPath(rx) {
      var ry = rx * RING_FLATTEN;
      return 'M' + (CX + rx) + ' ' + CY + 'A' + rx + ' ' + ry + ' 0 1 1 ' + (CX - rx) + ' ' + CY + 'A' + rx + ' ' + ry + ' 0 1 1 ' + (CX + rx) + ' ' + CY + 'Z';
    }

    // Build technical backdrop + orbital rings + animated yellow beads
    var nodes = [
      { ring: 0, angle: 20, size: 7 }, { ring: 0, angle: 110, size: 5.5 }, { ring: 0, angle: 200, size: 8 }, { ring: 0, angle: 290, size: 6 },
      { ring: 1, angle: 60, size: 6 }, { ring: 1, angle: 132, size: 8 }, { ring: 1, angle: 204, size: 5.5 }, { ring: 1, angle: 276, size: 7 }, { ring: 1, angle: 348, size: 6.5 }
    ];
    var dotsMarkup = '';
    for (var d = 0; d < 24; d++) {
      var ang = (d * 137.5 * Math.PI) / 180;
      var rad = 160 + ((d * 53) % 340);
      var dx = (CX + rad * Math.cos(ang) * 1.02).toFixed(1);
      var dy = (CY + rad * Math.sin(ang) * RING_FLATTEN * 1.6).toFixed(1);
      dotsMarkup += '<circle cx="' + dx + '" cy="' + dy + '" r="' + (0.9 + (d % 3) * 0.5) + '" fill="#A5A5A5" opacity="' + (0.3 + (d % 4) * 0.12) + '" />';
    }
    var beadsMarkup = nodes.map(function (nd) {
      var rx = RING_RX[nd.ring];
      var dur = nd.ring === 0 ? 55 : 75;
      var start = nd.angle / 360;
      var reverse = nd.ring === 1;
      var begin = (-dur * (reverse ? 1 - start : start)).toFixed(2);
      return '<g>' +
        '<circle r="' + (nd.size * 1.8) + '" fill="rgba(255,213,0,0.16)" />' +
        '<circle r="' + nd.size + '" fill="url(#cs-bead-grad)" stroke="rgba(255,255,255,0.6)" stroke-width="0.8" />' +
        '<circle cx="' + (-nd.size * 0.28) + '" cy="' + (-nd.size * 0.32) + '" r="' + (nd.size * 0.28) + '" fill="#FFFFFF" opacity="0.9" />' +
        '<animateMotion dur="' + dur + 's" begin="' + begin + 's" repeatCount="indefinite" path="' + ringPath(rx) + '"' +
        (reverse ? ' keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : '') + ' />' +
      '</g>';
    }).join('');

    orbitHost.innerHTML =
      '<svg viewBox="0 0 1000 1000" class="w-100 h-100 overflow-visible" aria-hidden="true">' +
        '<defs>' +
          '<radialGradient id="cs-bead-grad" cx="0.3" cy="0.3" r="0.8">' +
            '<stop offset="0" stop-color="#FFF5A6" /><stop offset="0.55" stop-color="#FFD500" /><stop offset="1" stop-color="#C79200" />' +
          '</radialGradient>' +
        '</defs>' +
        '<line x1="500" y1="90" x2="500" y2="910" stroke="rgba(255,255,255,0.12)" stroke-width="1" />' +
        '<line x1="60" y1="500" x2="940" y2="500" stroke="rgba(255,255,255,0.12)" stroke-width="1" />' +
        dotsMarkup +
        '<g fill="none" stroke="rgba(0,60,255,0.42)" stroke-width="1.2">' +
          '<ellipse cx="500" cy="500" rx="400" ry="228" opacity="0.85" />' +
          '<ellipse cx="500" cy="500" rx="530" ry="302.1" opacity="0.65" />' +
        '</g>' +
        beadsMarkup +
      '</svg>';

    // Build shared defs + rest object + 5 exploded plates
    var seamSlab = { half: MID.half - 2, radius: MID.radius - 2, top: MID.top + MID.depth - 1, depth: SEAM_GAP + 1 };
    var defsSvg =
      '<defs>' +
        '<linearGradient id="cs-side" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0" stop-color="#2D3035" /><stop offset="0.48" stop-color="#1E2023" /><stop offset="1" stop-color="#282A2E" />' +
        '</linearGradient>' +
        '<linearGradient id="cs-side-shade" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0.35" stop-color="#000" stop-opacity="0" /><stop offset="1" stop-color="#000" stop-opacity="0.45" />' +
        '</linearGradient>' +
        '<linearGradient id="cs-bevel" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#3A3D42" /><stop offset="1" stop-color="#1D1F22" />' +
        '</linearGradient>' +
        '<linearGradient id="cs-top" x1="0.1" y1="0" x2="0.9" y2="1">' +
          '<stop offset="0" stop-color="#26282C" /><stop offset="1" stop-color="#17191B" />' +
        '</linearGradient>' +
        '<linearGradient id="cs-inlay" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#1B1D20" /><stop offset="1" stop-color="#292B30" />' +
        '</linearGradient>' +
        '<linearGradient id="cs-seam" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0" stop-color="#FFE666" /><stop offset="0.5" stop-color="#FFD500" /><stop offset="1" stop-color="#FFB800" />' +
        '</linearGradient>' +
        '<linearGradient id="cs-logo-top" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#FFF08A" /><stop offset="0.6" stop-color="#FFD500" /><stop offset="1" stop-color="#E5B800" />' +
        '</linearGradient>' +
        '<filter id="cs-blur-sm" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3.5" /></filter>' +
        '<filter id="cs-blur-glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="10" /></filter>' +
        '<filter id="cs-blur-spill" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="18" /></filter>' +
      '</defs>';

    var seamGlowSvg =
      '<g class="n3-seam-pulse">' +
        '<path d="' + topPath(MID, 4, CX, BASE.top - MID.top) + '" fill="#FFD500" opacity="0.32" filter="url(#cs-blur-spill)" />' +
        '<path d="' + bodyPath(seamSlab) + '" fill="#FFD500" opacity="0.72" filter="url(#cs-blur-glow)" />' +
      '</g>' +
      '<path d="' + bodyPath(seamSlab) + '" fill="url(#cs-seam)" />';

    var midFaceMarks =
      faceMarkSvg(MID, 'left', 0.62, 0.42, 34, 7.5, '#C5C8CE', false) +
      faceMarkSvg(MID, 'left', 0.34, 0.42, 5, 5, '#8A8F98', false) +
      faceMarkSvg(MID, 'left', 0.42, 0.42, 5, 5, '#8A8F98', false) +
      faceMarkSvg(MID, 'right', 0.44, 0.42, 5, 5, '#8A8F98', false) +
      faceMarkSvg(MID, 'right', 0.52, 0.42, 5, 5, '#8A8F98', false) +
      faceMarkSvg(MID, 'right', 0.68, 0.42, 22, 4.5, '#C5C8CE', false) +
      '<g class="n3-seam-pulse">' + faceMarkSvg(MID, 'left', 0.2, 0.42, 8, 2.8, '#FFD500', true) + '</g>';

    var baseFloorShadow = '<path d="' + topPath({ half: BASE.half, radius: BASE.radius, top: BASE.top + BASE.depth + 30, depth: 0 }) + '" fill="rgba(0,0,0,0.45)" filter="url(#cs-blur-spill)" />';

    var restGroup =
      '<g id="csIsoRestGroup">' +
        slabBodySvg(BASE) + slabTopSvg(BASE, 10) +
        seamGlowSvg +
        slabBodySvg(MID) + slabTopSvg(MID, 11) + midFaceMarks +
        slabBodySvg(CAP) + slabTopSvg(CAP) +
        '<path d="' + topPath(CAP, 19) + '" fill="url(#cs-inlay)" stroke="rgba(255,255,255,0.14)" stroke-width="1.2" />' +
        coreLogoSvg(CX, CAP.top) +
      '</g>';

    var plateGroups = [
      // 0: Plate 01
      '<g id="csPlate0" opacity="0">' +
        '<g id="csPlate0Skirt" opacity="0"></g>' +
        slabBodySvg(PLATE_SLABS[0]) + slabTopSvg(PLATE_SLABS[0], 10) + plateNumberSvg(PLATE_SLABS[0], 1, false) +
      '</g>',
      // 1: Plate 02
      '<g id="csPlate1" opacity="0">' +
        '<path id="csPlate1Shadow" d="' + topPath(PLATE_SLABS[1], -6, CX, PLATE_SLABS[1].depth + 34) + '" fill="rgba(0,0,0,0.45)" filter="url(#cs-blur-spill)" opacity="0" />' +
        slabBodySvg({ half: PLATE_SLABS[1].half, radius: PLATE_SLABS[1].radius, top: PLATE_SLABS[1].top + PLATE_SLABS[1].depth - 1, depth: SKIRT[1] + 1 }) +
        slabBodySvg(PLATE_SLABS[1]) + slabTopSvg(PLATE_SLABS[1], 10) + plateNumberSvg(PLATE_SLABS[1], 2, false) +
      '</g>',
      // 2: Plate 03 (AI Core)
      '<g id="csPlate2" opacity="0">' +
        '<path id="csPlate2Shadow" d="' + topPath(MID, -6, CX, MID.depth + 34) + '" fill="rgba(0,0,0,0.45)" filter="url(#cs-blur-spill)" opacity="0" />' +
        seamGlowSvg +
        slabBodySvg(MID) + slabTopSvg(MID, 11) + midFaceMarks + plateNumberSvg(MID, 3, true) +
        '<g transform="translate(500 ' + MID.top + ') matrix(' + FACE_MATRIX.top + ' 0 0)">' +
          '<circle r="86" fill="#003CFF" opacity="0.28" filter="url(#cs-blur-spill)" />' +
          '<circle r="56" fill="none" stroke="#FFD500" stroke-width="1.6" opacity="0.9" />' +
          '<circle r="38" fill="none" stroke="#FFD500" stroke-width="1" stroke-dasharray="4 6" opacity="0.65" />' +
          '<circle r="9" fill="#FFD500" />' +
        '</g>' +
      '</g>',
      // 3: Plate 04
      '<g id="csPlate3" opacity="0">' +
        '<path id="csPlate3Shadow" d="' + topPath(PLATE_SLABS[3], -6, CX, PLATE_SLABS[3].depth + 34) + '" fill="rgba(0,0,0,0.45)" filter="url(#cs-blur-spill)" opacity="0" />' +
        slabBodySvg({ half: PLATE_SLABS[3].half, radius: PLATE_SLABS[3].radius, top: PLATE_SLABS[3].top + PLATE_SLABS[3].depth - 1, depth: SKIRT[3] + 1 }) +
        slabBodySvg(PLATE_SLABS[3]) + slabTopSvg(PLATE_SLABS[3]) +
        '<path d="' + topPath(PLATE_SLABS[3], 19) + '" fill="url(#cs-inlay)" stroke="rgba(255,255,255,0.14)" stroke-width="1.2" />' +
        plateNumberSvg(PLATE_SLABS[3], 4, false) +
      '</g>',
      // 4: Plate 05
      '<g id="csPlate4" opacity="0">' +
        '<path id="csPlate4Shadow" d="' + topPath(PLATE_SLABS[4], -6, CX, PLATE_SLABS[4].depth + 34) + '" fill="rgba(0,0,0,0.45)" filter="url(#cs-blur-spill)" opacity="0" />' +
        slabBodySvg({ half: PLATE_SLABS[4].half, radius: PLATE_SLABS[4].radius, top: PLATE_SLABS[4].top + PLATE_SLABS[4].depth - 1, depth: SKIRT[4] + 1 }) +
        slabBodySvg(PLATE_SLABS[4]) + slabTopSvg(PLATE_SLABS[4]) +
        '<path d="' + topPath(CAP, 19) + '" fill="url(#cs-inlay)" stroke="rgba(255,255,255,0.14)" stroke-width="1.2" />' +
        coreLogoSvg(CX, CAP.top) +
      '</g>'
    ].join('');

    coreHost.innerHTML =
      '<svg viewBox="0 0 1000 1000" class="w-100 h-100 overflow-visible" role="img" aria-label="Career Shield 5-stage isometric AI core">' +
        defsSvg + baseFloorShadow + restGroup + plateGroups +
      '</svg>';

    // Build SVG connector lines between each exploded plate corner & its card
    function tipX(i, side) {
      var slab = PLATE_SLABS[i];
      var offset = 0.866 * (2 * slab.half - 0.586 * slab.radius) * SCALES[i];
      return CX + (side === 'right' ? 1 : -1) * offset;
    }
    function cornerY(i) {
      return TARGET_TOPS[i] + PLATE_SLABS[i].depth / 2;
    }

    if (connectorHost) {
      var connParts = ['<svg id="csConnSvg" viewBox="0 0 1000 1000" class="w-100 h-100 overflow-visible" style="opacity:0;" aria-hidden="true">'];
      STAGES.forEach(function (st, i) {
        var plateX = tipX(i, st.side);
        var cardEdge = st.side === 'left' ? (CARD_EDGE_LEFT + CARD_WIDTH_LEFT) * 10 : (100 - CARD_EDGE_RIGHT - CARD_WIDTH_RIGHT) * 10;
        var dir = st.side === 'right' ? 1 : -1;
        var x1 = plateX + dir * 7;
        var x2 = cardEdge - dir * 10;
        var y = cornerY(i);
        connParts.push(
          '<g class="cs-conn-item" data-stage="' + i + '">' +
            '<line x1="' + x1.toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="rgba(207,202,193,0.5)" stroke-width="1.1" />' +
            '<line class="cs-conn-lit" x1="' + x1.toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="#FFD500" stroke-width="2" opacity="0" />' +
            '<circle cx="' + x1.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3" fill="#A8A399" />' +
            '<circle cx="' + x2.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (st.main ? 10 : 7) + '" fill="#003CFF" opacity="' + (st.main ? 0.35 : 0.18) + '" />' +
            '<circle cx="' + x2.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4" fill="#FFD500" />' +
          '</g>'
        );
      });
      connParts.push('</svg>');
      connectorHost.innerHTML = connParts.join('');
    }

    function renderStageCardBody(st, idx) {
      var appsHtml = '<div class="n3-stage-apps">' +
        st.apps.map(function (a) { return '<span class="n3-stage-app-pill">' + a + '</span>'; }).join('') +
      '</div>';
      return '<div class="d-flex justify-content-between align-items-center gap-2">' +
        '<div class="d-flex align-items-center gap-2">' +
          '<span class="n3-stage-card-num">' + String(idx + 1).padStart(2, '0') + '</span>' +
          '<p class="n3-stage-card-title">' + st.title + '</p>' +
        '</div>' +
        (st.main ? '<span class="ox-badge ox-badge-yellow">AI CORE</span>' : '') +
      '</div>' +
      '<p class="n3-stage-card-items">' + st.items.join(' · ') + '</p>' +
      appsHtml;
    }

    if (desktopCards) {
      desktopCards.innerHTML = STAGES.map(function (st, idx) {
        var topPct = ((cornerY(idx) / 1000) * 100).toFixed(2);
        var w = st.side === 'left' ? CARD_WIDTH_LEFT : CARD_WIDTH_RIGHT;
        var left = st.side === 'left' ? CARD_EDGE_LEFT : (100 - CARD_EDGE_RIGHT - w);
        return '<li class="n3-stage-card-slot" data-stage-slot="' + idx + '" style="top:' + topPct + '%;left:' + left + '%;width:' + w + '%;">' +
          '<div class="n3-stage-card" data-stage-card="' + idx + '" style="opacity:0;">' +
            renderStageCardBody(st, idx) +
          '</div>' +
        '</li>';
      }).join('');
    }

    if (mobileList) {
      mobileList.innerHTML = STAGES.map(function (st, idx) {
        return '<li class="col-12 col-sm-6">' +
          '<div class="n3-stage-card h-100" data-mobile-stage="' + idx + '">' +
            renderStageCardBody(st, idx) +
          '</div>' +
        '</li>';
      }).join('');
    }

    // Animation state loop
    var open = false;
    var hoveredIdx = null;
    var progress = 0;
    var targetProgress = 0;
    var mouseNx = 0, mouseNy = 0, curNx = 0, curNy = 0;
    var restGroupEl = document.getElementById('csIsoRestGroup');
    var connSvgEl = document.getElementById('csConnSvg');
    var plateEls = [0, 1, 2, 3, 4].map(function (i) { return document.getElementById('csPlate' + i); });
    var desktopCardEls = Array.prototype.slice.call(document.querySelectorAll('[data-stage-card]'));
    var connLitEls = Array.prototype.slice.call(document.querySelectorAll('.cs-conn-lit'));

    function setOpen(nextOpen) {
      open = nextOpen;
      targetProgress = open ? 1 : 0;
      visual.setAttribute('data-open', open ? 'true' : 'false');
      if (hitbox) hitbox.setAttribute('aria-expanded', open ? 'true' : 'false');
      desktopCardEls.forEach(function (el) {
        el.style.pointerEvents = open ? 'auto' : 'none';
      });
    }

    function setHovered(idx) {
      hoveredIdx = idx;
      desktopCardEls.forEach(function (el, i) {
        el.classList.toggle('is-lit', i === hoveredIdx);
      });
      connLitEls.forEach(function (el, i) {
        el.setAttribute('opacity', i === hoveredIdx ? '1' : '0');
      });
      if (idx !== null) setOpen(true);
    }

    function clamp(v) { return Math.min(1, Math.max(0, v)); }

    function tick() {
      progress += (targetProgress - progress) * 0.14;
      if (Math.abs(targetProgress - progress) < 0.001) progress = targetProgress;

      curNx += (mouseNx - curNx) * 0.1;
      curNy += (mouseNy - curNy) * 0.1;
      var rx = curNy * -3.5 + progress * 4;
      var ry = curNx * 3.5;
      var tiltTransform = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';
      if (tiltLayer) tiltLayer.style.transform = tiltTransform;
      if (cardTiltLayer) cardTiltLayer.style.transform = tiltTransform;

      var restOp = clamp(1 - progress * 18);
      if (restGroupEl) restGroupEl.setAttribute('opacity', restOp.toFixed(3));
      if (hintEl) hintEl.style.opacity = clamp(1 - progress * 3.5).toFixed(3);
      if (connSvgEl) connSvgEl.style.opacity = clamp((progress - 0.5) / 0.4).toFixed(3);

      for (var i = 0; i < 5; i++) {
        var delay = Math.abs(i - AI_PLATE) * 0.05;
        var p = clamp((progress - delay) / (1 - delay));
        var dy = TRAVEL[i] * p;
        var sc = 1 + (SCALES[i] - 1) * p;
        var pl = plateEls[i];
        var slabTop = PLATE_SLABS[i].top;
        if (pl) {
          pl.setAttribute('opacity', progress > 0.02 ? '1' : '0');
          pl.setAttribute('transform', 'translate(0 ' + dy.toFixed(2) + ') translate(500 ' + slabTop + ') scale(' + sc.toFixed(4) + ') translate(-500 ' + (-slabTop) + ')');
        }
        var cardEl = desktopCardEls[i];
        if (cardEl) {
          var dir = STAGES[i].side === 'left' ? -1 : 1;
          var shiftX = (-dir * 10) + (dir * 12) * progress;
          cardEl.style.opacity = clamp((progress - 0.3) / 0.6).toFixed(3);
          cardEl.style.transform = 'translateX(' + shiftX.toFixed(1) + '%)';
        }
      }

      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    visual.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var b = visual.getBoundingClientRect();
      mouseNx = ((e.clientX - b.left) / b.width - 0.5) * 2;
      mouseNy = ((e.clientY - b.top) / b.height - 0.5) * 2;
    });

    visual.addEventListener('pointerleave', function () {
      mouseNx = 0;
      mouseNy = 0;
      setHovered(null);
      setOpen(false);
    });

    if (hitbox) {
      hitbox.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse') setOpen(true);
      });
      hitbox.addEventListener('click', function () {
        setOpen(!open);
      });
      hitbox.addEventListener('blur', function () {
        setOpen(false);
      });
    }

    desktopCardEls.forEach(function (el, idx) {
      el.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse') setHovered(idx);
      });
      el.addEventListener('pointerleave', function () {
        setHovered(null);
      });
      el.addEventListener('click', function () {
        setHovered(hoveredIdx === idx ? null : idx);
      });
    });

    // Also allow tapping mobile cards to highlight
    var mobileCardEls = Array.prototype.slice.call(document.querySelectorAll('[data-mobile-stage]'));
    mobileCardEls.forEach(function (el) {
      el.addEventListener('click', function () {
        mobileCardEls.forEach(function (m) { m.classList.remove('is-lit'); });
        el.classList.add('is-lit');
      });
    });
  }

  function initLoadingForms() {
    document.querySelectorAll('form[data-loading-text]').forEach(function (form) {
      form.addEventListener('submit', function () {
        var btn = form.querySelector('button[type="submit"]');
        if (!btn || btn.disabled) return;
        var msg = form.getAttribute('data-loading-text') || 'Processing...';
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>' + msg;
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initTheme();
    initSidebarToggle();
    initNotifications();
    renderRadarCharts();
    initLoadingForms();
    initIsometricHeroCore();
  });
})();
