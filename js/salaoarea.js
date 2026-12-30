// Lugares subterrâneos: pedaços planos e isolados, longe de tudo, que o mundo normal não usa.
export const SALAO = { x:3000, z:-3000 };
export const CAVERNA = { x:-3000, z:-3000 };
export const noHall = (x, z) => Math.abs(x - SALAO.x) < 45 && z - SALAO.z < 30 && z - SALAO.z > -140;
export const noCaverna = (x, z) => Math.abs(x - CAVERNA.x) < 60 && z - CAVERNA.z < 40 && z - CAVERNA.z > -120;
export const noSalaoEscuro = (x, z) => noHall(x, z) || noCaverna(x, z);
