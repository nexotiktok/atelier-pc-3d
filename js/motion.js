/* Micro-animations progressives pour Atelier PC 3D.
   Aucun changement au moteur 3D ni aux interactions du configurateur. */
(() => {
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || !('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.06, rootMargin: '0px 0px -18px 0px' });

  const selectors = [
    '.hero-text', '.hero-steps', '.section-title',
    '.templates .tpl', '.steps .step', '.steplist .step',
    '.picker .card', '.selected-list', '.power', '.fps'
  ].join(',');

  function scan(root) {
    if (root.nodeType !== 1 && root !== document) return;
    if (root.matches && root.matches(selectors)) reveal(root);
    root.querySelectorAll?.(selectors).forEach(reveal);
  }

  function reveal(element) {
    if (element.dataset.ap3dMotion === 'done') return;
    element.dataset.ap3dMotion = 'done';
    element.classList.add('will-reveal');
    const siblings = element.parentElement ? Array.from(element.parentElement.children) : [];
    const index = Math.max(0, siblings.indexOf(element));
    element.style.animationDelay = Math.min(index % 7, 6) * 32 + 'ms';
    observer.observe(element);
  }

  scan(document);
  const mutations = new MutationObserver(records => {
    for (const record of records) {
      record.addedNodes.forEach(node => {
        if (node.nodeType === 1) scan(node);
      });
    }
  });
  mutations.observe(document.body, { childList: true, subtree: true });
})();
