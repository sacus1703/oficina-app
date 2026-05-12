// app/utils/formatters.ts

export function formatMoney(value: number): string {
  if (isNaN(value) || value === 0) return 'R$ 0,00';
  
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export function formatMoneyShort(value: number): string {
  if (isNaN(value)) return 'R$ 0';
  
  if (value >= 1000000) {
    return `R$ ${(value / 1000000).toFixed(1)}Mi`;
  }
  
  if (value >= 1000) {
    return `R$ ${(value / 1000).toFixed(1)}k`;
  }
  
  return `R$ ${Math.floor(value)}`;
}

export function formatNumber(value: number): string {
  if (isNaN(value)) return '0';
  return value.toLocaleString('pt-BR');
}

export function parseMoney(value: string): number {
  // Remove tudo que não é número ou vírgula
  let cleaned = value.replace(/[^\d,]/g, '');
  // Substitui vírgula por ponto
  cleaned = cleaned.replace(',', '.');
  const number = parseFloat(cleaned);
  return isNaN(number) ? 0 : number;
}

export function formatMoneyInput(value: string): string {
  // Remove tudo que não é número
  let numbers = value.replace(/\D/g, '');
  
  if (numbers.length === 0) return '';
  
  // Converte para centavos
  let cents = parseInt(numbers, 10);
  
  // Formata como moeda
  const real = Math.floor(cents / 100);
  const centavos = cents % 100;
  
  return `R$ ${real.toLocaleString('pt-BR')},${centavos.toString().padStart(2, '0')}`;
}