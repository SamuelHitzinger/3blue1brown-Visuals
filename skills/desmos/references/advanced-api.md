# Advanced API recipes

Official API: https://www.desmos.com/api/v1.11/docs/index.html

JavaScript generators run directly in the embedded calculator. They do not automate a browser. Use public API first. These additional fields rely on opaque state structure and may change even with API 1.11 pinned. Get saved state with `calculator.getState()` before changing undocumented fields. `bridge.batch` performs graph-state rollback if it throws; invalid math returns errors without rollback.

## Batch expression generator

```javascript
const expressions = Array.from({length: 100}, (_, i) => ({
  id: `wave_${i}`,
  latex: `y=\\sin(x+${i / 10})+${i / 20}`,
  color: '#2d70b3', lineOpacity: '0.15'
}));
calculator.setExpressions(expressions);
return {created: expressions.length};
```

## Folder, clickable point, native ticker

```javascript
await bridge.batch({
  expressions: [
    {id: 'counter', latex: 'n=0'},
    {id: 'action', latex: 'n\\to n+1'}
  ]
});
await bridge.batch({
  experimental: true,
  items: [
    {id: 'controls', type: 'folder', title: 'Controls', collapsed: false},
    {id: 'button', type: 'expression', folderId: 'controls',
      latex: '(0,0)', showLabel: true, label: 'Increment',
      clickableInfo: {enabled: true, latex: 'n\\to n+1'} }
  ],
  ticker: {handlerLatex: 'n\\to n+1', minStepLatex: '100', playing: false, open: true}
});
return bridge.summary();
```

Clickable points are configured through the API. Their physical click behavior is not automated or UI-tested. Native `desmos_action` is separately verified by checking variable changes.

## Detailed slider settings

```javascript
await bridge.batch({expressions:[{id:'phase', latex:'p=0', sliderBounds:{min:'0',max:'6.283185307'}}]});
await bridge.batch({experimental:true, items:[{
  id:'phase', type:'expression',
  slider:{hardMin:true,hardMax:true,min:'0',max:'6.283185307',step:'',animationPeriod:4000,loopMode:'LOOP_FORWARD',isPlaying:true}
}]});
return bridge.summary();
```

If Desmos ignores an advanced field, inspect the returned raw expression and adjust to the loaded runtime. Use public `playing` for simple start/stop. For precise real-time rates, prefer `desmos_clock`.

## State semantics

States are sparse: default values are often absent. Missing ticker `playing` means false. Deep state patches merge object keys; arrays replace completely. `order` must contain every existing expression-list ID exactly once. Raw state may contain image data URLs; avoid returning full state to chat unless needed.

Rendering and persistence are separate. Expressions/settings/graph state persist. Studio wall clocks persist as namespaced `desmosStudio` metadata in checkpoints/state exports and resume from their last phase. Arbitrary JavaScript closures, intervals and custom event listeners do not persist. Arbitrary scripts can have effects outside calculator state that rollback cannot undo. Never blindly retry a timed-out script.
