// One desmos_script call builds this entire interactive graph.
calculator.setBlank();
calculator.updateSettings({ showGrid: false, showXAxis: false, showYAxis: false });
calculator.setMathBounds({ left: -8, right: 8, bottom: -5, top: 5 });
calculator.setExpressions([
  { id: 'phase', latex: 'a=0', sliderBounds: { min: '0', max: '6.283185307' } },
  { id: 'ratio', latex: 'k=3', sliderBounds: { min: '1', max: '9', step: '1' } },
  { id: 'radius', latex: 'r=3', sliderBounds: { min: '1', max: '4' } },
  { id: 'counter', latex: 'n=0' },
  { id: 'orbit', latex: '(r\\cos(t),r\\sin(t))', parametricDomain: { min: '0', max: '2\\pi' }, color: '#b6c9bc', lineWidth: '2' },
  { id: 'trace', latex: '(r\\cos(t)+\\cos(kt),r\\sin(t)+\\sin(kt))', parametricDomain: { min: '0', max: '2\\pi' }, color: '#2d70b3', lineWidth: '3' },
  { id: 'arm', latex: '((1-t)r\\cos(a)+t(r\\cos(a)+\\cos(ka)),(1-t)r\\sin(a)+t(r\\sin(a)+\\sin(ka)))', parametricDomain: { min: '0', max: '1' }, color: '#388c46', lineWidth: '4' },
  { id: 'point', latex: '(r\\cos(a)+\\cos(ka),r\\sin(a)+\\sin(ka))', color: '#c74440', pointSize: '14', showLabel: true, label: 'Orbiting point' },
  { id: 'reset', latex: 'a\\to0,n\\to0' },
  { id: 'step', latex: 'a\\to a+0.12,n\\to n+1' },
  { id: 'note', type: 'text', text: 'Adjust k and r. Play a, run Step, or use the ticker to animate. Built entirely through the Desmos API.' }
]);
await bridge.batch({ experimental: true,
  items: [{ id: 'button', type: 'expression', latex: '(-5,0)', showLabel: true, label: 'Step', color: '#6042a6', pointSize: '22', clickableInfo: { enabled: true, latex: 'a\\to a+0.12,n\\to n+1' } }],
  ticker: { handlerLatex: 'a\\to a+0.001dt,n\\to n+1', minStepLatex: '33', playing: false, open: true }
});
return { title: 'Kinetic orbits', controls: ['a', 'k', 'r'], features: ['parametric curves', 'sliders', 'action', 'clickable point', 'ticker'] };
