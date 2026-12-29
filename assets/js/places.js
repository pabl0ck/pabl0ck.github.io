// Orthographic globe. Texture source: https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg
(() => {
  const atlas = document.querySelector('.places-atlas');
  if (!atlas) return;
  const inputs = [...atlas.querySelectorAll('[name="places-city"]')];
  const legacyCities = {
    'photo-mit': 'cambridge',
    'photo-cariopt': 'rio',
    'photo-imc': 'blagoevgrad'
  };
  function cityFromHash(hash) {
    const id = decodeURIComponent(hash.replace(/^#/, ''));
    const value = legacyCities[id] || (id.startsWith('places-') ? id.slice(7) : null);
    return value ? inputs.find(input => input.value === value) : null;
  }
  let onCitySelect = () => {};
  function selectCity(input, updateHash = false) {
    input.checked = true;
    onCitySelect(input);
    if (updateHash) {
      const targetHash = '#places-' + input.value;
      if (location.hash !== targetHash) history.replaceState(null, '', targetHash);
    }
  }
  const initialHashCity = cityFromHash(location.hash);
  if (initialHashCity) initialHashCity.checked = true;
  for (const input of inputs) {
    input.addEventListener('click', () => selectCity(input, true));
  }
  for (const link of document.querySelectorAll('a[data-city]')) {
    const city = inputs.find(input => input.value === link.dataset.city);
    link.addEventListener('click', () => { if (city) selectCity(city); });
  }
  window.addEventListener('hashchange', () => {
    const id = decodeURIComponent(location.hash.replace(/^#/, ''));
    const city = cityFromHash(location.hash);
    if (city) selectCity(city);
    if (city || id === 'photos') document.getElementById('places')?.scrollIntoView({block: 'start'});
  });
  const zoom = document.querySelector('.places-zoom');
  zoom.addEventListener('click', () => zoom.close());
  zoom.addEventListener('close', () => zoom.querySelector('img')?.remove());
  for (const photo of atlas.querySelectorAll('.places-story img')) {
    const link = document.createElement('a');
    link.href = photo.src;
    link.className = 'places-photo';
    link.title = 'Open full photo';
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      zoom.prepend(photo.cloneNode());
      zoom.showModal();
    });
    photo.replaceWith(link);
    link.append(photo);
  }
  const canvas = atlas.querySelector('.globe-surface');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const overlay = atlas.querySelector('.globe-markers');
  const radians = Math.PI / 180;
  const home = inputs.find(input => input.defaultChecked);
  const selected = inputs.find(input => input.checked) || home;
  let view = {lat: Number(selected.dataset.lat), lon: Number(selected.dataset.lon)};
  let frame = 0;
  let flight = null;
  let drag = null;
  const texture = new Image();

  function vector(lat, lon) {
    const phi = lat * radians, theta = lon * radians;
    return [Math.cos(phi) * Math.sin(theta), Math.sin(phi), Math.cos(phi) * Math.cos(theta)];
  }

  const cities = inputs.map(input => {
    const marker = document.createElement('button');
    marker.className = 'globe-marker';
    marker.type = 'button';
    const label = document.getElementById(input.getAttribute('aria-controls')).querySelector('h3').textContent;
    marker.setAttribute('aria-label', 'Show ' + label);
    const name = document.createElement('span');
    name.textContent = label;
    marker.append(name);
    overlay.append(marker);
    const lat = Number(input.dataset.lat), lon = Number(input.dataset.lon);
    marker.addEventListener('click', () => selectCity(input, true));
    return {marker, input, point: vector(lat, lon)};
  });
  onCitySelect = input => flyTo(Number(input.dataset.lat), Number(input.dataset.lon));

  // Shared mesh vertices keep coastlines continuous across neighboring texture patches.
  function makeMesh(step) {
    const points = [];
    const cols = 360 / step, rows = 180 / step;
    for (let row = 0; row <= rows; row++) {
      for (let col = 0; col <= cols; col++) {
        points.push(vector(90 - row * step, -180 + col * step));
      }
    }
    return {cols, rows, points};
  }
  const detailed = makeMesh(5), moving = makeMesh(10);

  // At globe scale nearby cities can share a tap target. Spread their buttons
  // apart in screen space, keeping the selected city at its true location.
  function positionMarkers(project, size) {
    const scale = size / canvas.clientWidth;
    const gap = 34 * scale;
    const pins = [];
    for (const {marker, input, point} of cities) {
      const [x, y, depth] = project(point);
      marker.hidden = depth < .025;
      marker.setAttribute('aria-pressed', String(input.checked));
      if (!marker.hidden) pins.push({marker, fixed: input.checked, x, y, originX: x, originY: y});
    }

    for (let pass = 0; pass < 8; pass++) {
      let moved = false;
      for (let i = 0; i < pins.length; i++) {
        const a = pins[i];
        for (let j = i + 1; j < pins.length; j++) {
          const b = pins[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const distance = Math.hypot(dx, dy);
          if (distance >= gap - .1) continue;
          const shift = (gap - distance) / (a.fixed || b.fixed ? 1 : 2);
          const moveX = distance ? shift * dx / distance : shift;
          const moveY = distance ? shift * dy / distance : 0;
          if (!a.fixed) { a.x -= moveX; a.y -= moveY; }
          if (!b.fixed) { b.x += moveX; b.y += moveY; }
          moved = true;
        }
      }
      if (!moved) break;
    }

    ctx.strokeStyle = '#dcfff0ce';
    ctx.lineWidth = scale;
    for (const {marker, x, y, originX, originY} of pins) {
      if (Math.hypot(x - originX, y - originY) > 6 * scale) {
        ctx.beginPath();
        ctx.moveTo(originX, originY);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      marker.style.left = x / size * 100 + '%';
      marker.style.top = y / size * 100 + '%';
      marker.classList.toggle('label-above', pins.some(other =>
        other.y > y && other.y - y < 48 * scale && Math.abs(other.x - x) < 62 * scale
      ));
    }
  }

  function draw() {
    if (!texture.naturalWidth || canvas.hidden) return;
    const size = Math.round(Math.min(820, canvas.clientWidth * Math.min(2, devicePixelRatio || 1)));
    if (size < 1) return;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    const r = size / 2;
    const lat = view.lat * radians, lon = view.lon * radians;
    const sy = Math.sin(lon), cy = Math.cos(lon), sp = Math.sin(lat), cp = Math.cos(lat);
    function project([x, y, z]) {
      const forward = x * sy + z * cy;
      return [r * (1 + x * cy - z * sy), r * (1 - y * cp + forward * sp), y * sp + forward * cp];
    }
    const mesh = drag || flight ? moving : detailed;
    const screen = mesh.points.map(project);
    const sw = texture.width / mesh.cols, sh = texture.height / mesh.rows;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(r, r, r, 0, 2 * Math.PI);
    ctx.clip();
    ctx.fillStyle = '#1b3846';
    ctx.fillRect(0, 0, size, size);

    // Each half-cell maps three corners of the flat texture to the rotated sphere.
    function triangle(a, b, c, sx, sy, dx, dy) {
      if (a[2] + b[2] + c[2] <= 0) return;
      const xx = (b[0] - a[0]) / dx, xy = (b[1] - a[1]) / dx;
      const yx = (c[0] - a[0]) / dy, yy = (c[1] - a[1]) / dy;
      const mx = (a[0] + b[0] + c[0]) / 3;
      const my = (a[1] + b[1] + c[1]) / 3;
      ctx.save();
      ctx.beginPath();
      // Overlap edges by a fraction of a pixel to avoid antialiasing seams.
      for (const [i, point] of [a, b, c].entries()) {
        const vx = point[0] - mx, vy = point[1] - my;
        const scale = .8 / (Math.hypot(vx, vy) || 1);
        const x = point[0] + vx * scale, y = point[1] + vy * scale;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.clip();
      ctx.setTransform(xx, xy, yx, yy, a[0] - xx*sx - yx*sy, a[1] - xy*sx - yy*sy);
      const left = Math.max(0, Math.min(sx, sx+dx) - 1);
      const top = Math.max(0, Math.min(sy, sy+dy) - 1);
      const w = Math.min(texture.width-left, sw+2), h = Math.min(texture.height-top, sh+2);
      ctx.drawImage(texture, left, top, w, h, left, top, w, h);
      ctx.restore();
    }
    for (let row = 0; row < mesh.rows; row++) {
      for (let col = 0; col < mesh.cols; col++) {
        const a = row * (mesh.cols + 1) + col;
        const b = a + 1, c = a + mesh.cols + 1, d = c + 1;
        triangle(screen[a], screen[b], screen[c], col*sw, row*sh, sw, sh);
        triangle(screen[d], screen[c], screen[b], (col+1)*sw, (row+1)*sh, -sw, -sh);
      }
    }
    const shade=ctx.createRadialGradient(r*.56,r*.52,r*.08,r*1.25,r*1.09,r*1.12);
    shade.addColorStop(0,'rgba(154,202,217,.08)');
    shade.addColorStop(.57,'rgba(13,35,58,.15)');
    shade.addColorStop(1,'rgba(4,13,28,.91)');
    ctx.fillStyle=shade; ctx.fillRect(0,0,size,size);
    const rim=ctx.createRadialGradient(r,r,r*.89,r,r,r);
    rim.addColorStop(0,'rgba(110,201,255,0)'); rim.addColorStop(.94,'rgba(103,184,233,.16)'); rim.addColorStop(1,'rgba(175,228,253,.57)');
    ctx.fillStyle=rim; ctx.fillRect(0,0,size,size);
    positionMarkers(project, size);
    ctx.restore();
  }
  function render(time) {
    frame = 0;
    if (flight) {
      const t = Math.min(1, (time - flight.start) / 550);
      const eased = t * t * (3 - 2*t);
      view.lat = flight.lat + flight.dlat * eased;
      view.lon = flight.lon + flight.dlon * eased;
      if (t === 1) flight = null;
    }
    draw();
    if (flight) schedule();
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  function flyTo(lat, lon) {
    drag = null;
    const delta = ((lon - view.lon) % 360 + 540) % 360 - 180;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      flight = null;
      view = {lat, lon};
    } else {
      flight = {lat: view.lat, lon: view.lon, dlat: lat - view.lat, dlon: delta, start: performance.now()};
    }
    schedule();
  }
  function rotate(lat, lon) {
    flight = null;
    view = {lat: Math.max(-87, Math.min(87, lat)), lon: lon % 360};
    schedule();
  }
  canvas.addEventListener('pointerdown', event=>{
    if (event.button!==0 || !event.isPrimary) return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,...view}; flight=null;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event=>{
    if (!drag || event.pointerId!==drag.id) return;
    const factor=135/canvas.clientWidth;
    rotate(drag.lat+(event.clientY-drag.y)*factor,drag.lon-(event.clientX-drag.x)*factor);
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;schedule();});
  canvas.addEventListener('keydown',event=>{
    const deltas={ArrowRight:[0,12],ArrowLeft:[0,-12],ArrowUp:[12,0],ArrowDown:[-12,0]};
    if (!Object.hasOwn(deltas,event.key)) return;
    event.preventDefault();
    const [lat,lon]=deltas[event.key];rotate(view.lat+lat,view.lon+lon);
  });
  atlas.querySelector('.globe-reset').addEventListener('click', () => home.click());
  texture.onload=()=>{
    canvas.hidden=false; overlay.hidden=false;
    atlas.querySelector('.globe-poster').hidden=true;
    atlas.querySelector('.globe-tools').hidden=false;
    new ResizeObserver(schedule).observe(canvas);
    schedule();
  };
  function loadTexture() { texture.src='assets/images/earth-surface.webp'; }
  if ('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>{
      if (entries.some(entry=>entry.isIntersecting)) { observer.disconnect(); loadTexture(); }
    },{rootMargin:'500px'});
    observer.observe(atlas);
  } else loadTexture();
})();
