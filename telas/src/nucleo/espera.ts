/**
 * A página "esperando o administrador aceitar" olha sozinha se a conta já foi aceita. Nos 2 primeiros minutos, a cada
 * 15 s (o administrador costuma estar do lado); depois a cada minuto; depois de 10 minutos para, e fica só o botão
 * (e uma olhada quando a pessoa volta para a aba). Cada olhada é um pedido de entrada, que fica no registro do
 * administrador: por isso não é mais frequente nem dura mais.
 */
export const RAPIDO_ATE = 2 * 60 * 1000;
export const PARAR_DEPOIS_DE = 10 * 60 * 1000;

/** Quanto esperar até a próxima olhada, dado há quanto tempo a página está aberta. null = não olhar mais sozinha. */
export function proximaOlhada(esperandoHa: number): number | null {
  if (esperandoHa >= PARAR_DEPOIS_DE) return null;
  return esperandoHa < RAPIDO_ATE ? 15_000 : 60_000;
}
