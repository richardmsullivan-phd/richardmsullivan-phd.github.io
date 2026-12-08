(async () => {
    const stage = document.querySelector('.hurricane-stage');
    if (!stage) return;
    const fallback = stage.querySelector('img');
    const popup = stage.querySelector('.storm-popup');
    const popupName = popup.querySelector('strong');
    const popupLandfall = popup.querySelector('.storm-landfall');
    const popupPeak = popup.querySelector('.storm-peak');
    const svgNS = 'http://www.w3.org/2000/svg';
    const fmt = new Intl.DateTimeFormat('en-US', {dateStyle:'medium', timeZone:'UTC'});
    try {
        const [mapResponse, detailsResponse] = await Promise.all([
            fetch(fallback.getAttribute('src')),
            fetch('artwork/storm-details.json')
        ]);
        if (!mapResponse.ok || !detailsResponse.ok) return;
        const mapDocument = new DOMParser().parseFromString(await mapResponse.text(), 'image/svg+xml');
        const details = await detailsResponse.json();
        const svg = document.importNode(mapDocument.documentElement, true);
        if (svg.namespaceURI !== svgNS || svg.localName !== 'svg') return;
        // Once inline, SVG title elements would produce native browser tooltips.
        // Keep the map's accessible label and description, but use only our storm popup.
        svg.removeAttribute('title');
        svg.querySelectorAll('title').forEach(title => title.remove());
        svg.querySelectorAll('[title]').forEach(node => node.removeAttribute('title'));
        [...svg.children].filter(node => node.localName !== 'desc')
            .forEach(node => node.setAttribute('aria-hidden','true'));
        svg.classList.add('atlantic-map','storm-map');
        svg.setAttribute('aria-label','North Atlantic hurricanes, 2005–2024. Select an orange track for storm details.');
        svg.setAttribute('role','group');
        svg.removeAttribute('width');
        svg.removeAttribute('height');
        const paths = Object.entries(details).map(([id, storm]) => ({
            source: svg.querySelector('#storm-'+id),
            storm
        }));
        if (!paths.every(({source})=>source)) return;
        let current = null, pinned = null;
        const accent = document.createElementNS(svgNS,'path');
        accent.setAttribute('class','storm-accent');
        const show = (target, storm, event) => {
            if (current !== target) {
                current = target;
                accent.setAttribute('d',target.getAttribute('d'));
            }
            popupName.textContent = storm.name;
            popupLandfall.textContent = fmt.format(new Date(storm.date+'T00:00:00Z'))+' UTC · '+storm.landfall+' kt at landfall';
            popupPeak.textContent = 'Peak tropical Atlantic wind: '+storm.peak+' kt';
            popup.hidden = false;
            const rect = stage.getBoundingClientRect();
            let x = rect.width - popup.offsetWidth - 8, y = 8;
            if (event?.pointerType === 'mouse' && !pinned) {
                x = event.clientX - rect.left + 14;
                if (x + popup.offsetWidth > rect.width - 8) x -= popup.offsetWidth + 28;
                y = event.clientY - rect.top + 14;
                if (y + popup.offsetHeight > rect.height - 8) y -= popup.offsetHeight + 28;
            }
            popup.style.left = Math.max(6, Math.min(x, rect.width-popup.offsetWidth-6))+'px';
            popup.style.top = Math.max(6, Math.min(y, rect.height-popup.offsetHeight-6))+'px';
        };
        const clear = () => {
            accent.removeAttribute('d');
            current = pinned = null;
            popup.hidden = true;
        };
        const layer = document.createElementNS(svgNS,'g');
        layer.setAttribute('aria-label','Major landfall storms');
        for (const {source, storm} of paths) {
            const target = document.createElementNS(svgNS,'path');
            target.setAttribute('d',source.getAttribute('d'));
            target.setAttribute('class','storm-target');
            target.setAttribute('tabindex','0');
            target.setAttribute('role','button');
            target.setAttribute('aria-label',storm.name+', strongest major landfall '+fmt.format(new Date(storm.date+'T00:00:00Z'))+' UTC, '+storm.landfall+' knots at landfall, peak tropical Atlantic wind '+storm.peak+' knots');
            target.dataset.storm = storm.name;
            target.addEventListener('pointerenter',e => { if (e.pointerType === 'mouse' && !pinned) show(target,storm,e); });
            target.addEventListener('pointermove',e => { if (e.pointerType === 'mouse' && !pinned && current !== target) show(target,storm,e); });
            target.addEventListener('pointerleave',() => { if (current === target && !pinned && !target.matches(':focus-visible')) clear(); });
            target.addEventListener('focus',() => { if (target.matches(':focus-visible')) {pinned = null;show(target,storm);} });
            target.addEventListener('blur',() => { if (current === target && !pinned) clear(); });
            const toggle = () => {
                if (pinned === target) {clear();return;}
                pinned = target;
                show(target,storm);
            };
            target.addEventListener('click',toggle);
            target.addEventListener('keydown',e => {
                if (e.key === 'Enter' || e.key === ' ') {e.preventDefault();toggle();}
            });
            layer.append(target);
        }
        layer.prepend(accent);
        svg.append(layer);
        svg.addEventListener('click',e => {if (!e.target.classList.contains('storm-target')) clear();});
        document.addEventListener('pointerdown',e => {if (!stage.contains(e.target)) clear();});
        document.addEventListener('keydown',e => {if (e.key==='Escape') clear();});
        window.addEventListener('resize',clear);
        fallback.replaceWith(svg);
        stage.classList.add('is-ready');
    } catch {
        // The existing static graphic remains visible if the enhancement fails.
    }
})();
