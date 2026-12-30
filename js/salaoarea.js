// Onde fica o salão escuro: um pedaço plano e isolado, longe de tudo, que o mundo normal não usa.
export const SALAO = { x:3000, z:-3000 };
export const noSalaoEscuro = (x, z) => Math.abs(x - SALAO.x) < 45 && z - SALAO.z < 30 && z - SALAO.z > -140;
