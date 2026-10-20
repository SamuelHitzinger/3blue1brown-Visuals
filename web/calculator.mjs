export function makeCalculator(Desmos, element, settings = {}) {
  const { calculatorType = 'graphing', ...options } = settings;
  const name = { graphing: 'GraphingCalculator', '3d': 'Calculator3D' }[calculatorType];
  if (!name) throw Error('calculatorType must be graphing or 3d.');
  if (typeof Desmos?.[name] !== 'function' || Desmos.enabledFeatures?.[name] === false) throw Error(`Desmos ${name} unavailable for this API key.`);
  return Desmos[name](element, { actions: true, images: true, folders: true, notes: true, authorFeatures: true, ...(calculatorType==='3d'?{beta3d:true}:{}), ...options });
}
