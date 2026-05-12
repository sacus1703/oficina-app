// app/utils/dateUtils.ts

export function getMesAtual(): string {
  const meses = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  const data = new Date();
  return `${meses[data.getMonth()]} ${data.getFullYear()}`;
}

export function getMesAnoAtual(): { mes: number; ano: number } {
  const data = new Date();
  return {
    mes: data.getMonth() + 1,
    ano: data.getFullYear()
  };
}

export function getMesAnoReferencia(mes: number, ano: number): string {
  const meses = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  return `${meses[mes - 1]} ${ano}`;
}