import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

// ============================================
// TIPOS
// ============================================

export type ConfiguracaoEmpresa = {
  nomeOficina: string;
  cnpj: string;
  endereco: string;
  telefone: string;
  email: string;
  responsavel: string;
  motorEcia: string;
  cidade: string;
  logo?: string;
  mensagemRodape?: string;
  garantiaMeses?: number;
};

export type DadosRecibo = {
  clienteNome: string;
  clienteTelefone: string;
  clienteEmail: string;
  clienteDocumento?: string;
  equipamento: string;
  descricao: string;
  valor: number;
  formaPagamento: string;
  observacoes: string;
  desconto?: number;
  acrescimo?: number;
};

// ============================================
// FUNÇÕES AUXILIARES
// ============================================

/**
 * Formatar valor para moeda brasileira
 */
function formatarMoeda(valor: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(valor);
}

/**
 * Formatar data para padrão brasileiro
 */
function formatarData(data: Date): string {
  return data.toLocaleDateString('pt-BR');
}

/**
 * Formatar número do recibo
 */
function formatarNumeroRecibo(numero: number): string {
  return String(numero).padStart(6, '0');
}

/**
 * Calcular valor total com desconto/acréscimo
 */
function calcularValorTotal(valor: number, desconto: number = 0, acrescimo: number = 0): number {
  let total = valor;
  if (desconto > 0) total -= desconto;
  if (acrescimo > 0) total += acrescimo;
  return total;
}

// ============================================
// GERADOR DE HTML
// ============================================

/**
 * Gerar HTML do recibo
 */
export function gerarHtmlRecibo(
  dados: DadosRecibo,
  config: ConfiguracaoEmpresa,
  numero: number
): string {
  const dataAtual = formatarData(new Date());
  const valorOriginal = dados.valor;
  const valorFinal = calcularValorTotal(valorOriginal, dados.desconto, dados.acrescimo);
  const valorFormatado = formatarMoeda(valorFinal);
  const valorOriginalFormatado = formatarMoeda(valorOriginal);
  const garantia = config.garantiaMeses || 3;
  const mensagemRodape = config.mensagemRodape || 'Este recibo serve como comprovante de pagamento';

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Recibo ${formatarNumeroRecibo(numero)}</title>
      <style>
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        body {
          font-family: 'Courier New', Courier, monospace;
          background: #e0e0e0;
          padding: 40px 20px;
          display: flex;
          justify-content: center;
          align-items: center;
          min-height: 100vh;
        }
        
        .recibo {
          max-width: 800px;
          width: 100%;
          margin: 0 auto;
          background: white;
          box-shadow: 0 10px 40px rgba(0,0,0,0.1);
        }
        
        /* Estilo para impressão */
        @media print {
          body {
            background: white;
            padding: 0;
            margin: 0;
          }
          .recibo {
            box-shadow: none;
            margin: 0;
            padding: 20px;
          }
          .no-print {
            display: none;
          }
        }
        
        /* Conteúdo do recibo */
        .recibo-content {
          padding: 30px;
        }
        
        /* Header */
        .header {
          text-align: center;
          border-bottom: 2px solid #000;
          padding-bottom: 20px;
          margin-bottom: 20px;
        }
        
        .header h1 {
          font-size: 24px;
          margin-bottom: 10px;
          text-transform: uppercase;
          letter-spacing: 2px;
        }
        
        .header p {
          font-size: 11px;
          margin: 3px 0;
          color: #333;
        }
        
        .header .destaque {
          font-weight: bold;
          margin-top: 8px;
        }
        
        /* Número do recibo */
        .recibo-numero {
          text-align: center;
          margin: 25px 0;
        }
        
        .recibo-numero span {
          border: 2px solid #000;
          padding: 8px 25px;
          font-size: 16px;
          font-weight: bold;
          letter-spacing: 2px;
          background: #f5f5f5;
        }
        
        /* Seções */
        .secao {
          margin: 20px 0;
          padding: 15px;
          border: 1px solid #ddd;
          border-radius: 4px;
        }
        
        .secao-titulo {
          font-size: 14px;
          font-weight: bold;
          margin-bottom: 12px;
          padding-bottom: 5px;
          border-bottom: 1px solid #ddd;
          text-transform: uppercase;
          color: #555;
        }
        
        .linha {
          margin: 8px 0;
          display: flex;
          flex-wrap: wrap;
        }
        
        .label {
          font-weight: bold;
          min-width: 120px;
          font-size: 12px;
          color: #666;
        }
        
        .valor {
          flex: 1;
          font-size: 12px;
          color: #333;
        }
        
        /* Valores em destaque */
        .valor-destaque {
          margin-top: 15px;
          padding-top: 10px;
          border-top: 2px dashed #000;
          text-align: right;
        }
        
        .valor-destaque .label {
          font-size: 16px;
          font-weight: bold;
          color: #000;
        }
        
        .valor-destaque .valor {
          font-size: 20px;
          font-weight: bold;
          color: #28a745;
        }
        
        /* Observações */
        .observacoes {
          background: #f9f9f9;
          padding: 12px;
          margin: 15px 0;
          border-left: 3px solid #007BFF;
          font-style: italic;
        }
        
        .observacoes p {
          margin: 5px 0;
          font-size: 11px;
        }
        
        /* Assinatura */
        .assinatura {
          margin-top: 40px;
          text-align: center;
        }
        
        .assinatura-data {
          margin-bottom: 20px;
          font-size: 12px;
        }
        
        .assinatura-linha {
          width: 300px;
          margin: 0 auto;
          border-top: 1px solid #000;
          padding-top: 10px;
        }
        
        .assinatura-linha p {
          font-size: 11px;
          color: #666;
        }
        
        /* Footer */
        .footer {
          margin-top: 25px;
          padding-top: 15px;
          border-top: 1px solid #ddd;
          text-align: center;
          font-size: 9px;
          color: #999;
        }
        
        /* Grade de serviços */
        .tabela-servicos {
          width: 100%;
          margin: 10px 0;
          border-collapse: collapse;
        }
        
        .tabela-servicos th,
        .tabela-servicos td {
          border: 1px solid #ddd;
          padding: 8px;
          text-align: left;
          font-size: 11px;
        }
        
        .tabela-servicos th {
          background: #f5f5f5;
          font-weight: bold;
        }
        
        /* Badges */
        .badge {
          display: inline-block;
          padding: 2px 8px;
          border-radius: 4px;
          font-size: 10px;
          font-weight: bold;
        }
        
        .badge-pago {
          background: #d4edda;
          color: #155724;
        }
        
        .badge-pendente {
          background: #fff3cd;
          color: #856404;
        }
      </style>
    </head>
    <body>
      <div class="recibo">
        <div class="recibo-content">
          <!-- Header com dados da empresa -->
          <div class="header">
            <h1>${config.nomeOficina}</h1>
            <p>CNPJ: ${config.cnpj}</p>
            <p>${config.endereco} - ${config.cidade}</p>
            <p>Tel: ${config.telefone} | Email: ${config.email}</p>
            <p class="destaque">Motorícia: ${config.motorEcia} | Responsável: ${config.responsavel}</p>
          </div>
          
          <!-- Número do recibo -->
          <div class="recibo-numero">
            <span>RECIBO Nº ${formatarNumeroRecibo(numero)}</span>
          </div>
          
          <!-- Dados do Cliente -->
          <div class="secao">
            <div class="secao-titulo">📋 DADOS DO CLIENTE</div>
            <div class="linha">
              <div class="label">Nome:</div>
              <div class="valor">${dados.clienteNome}</div>
            </div>
            ${dados.clienteTelefone ? `
              <div class="linha">
                <div class="label">Telefone:</div>
                <div class="valor">${dados.clienteTelefone}</div>
              </div>
            ` : ''}
            ${dados.clienteEmail ? `
              <div class="linha">
                <div class="label">E-mail:</div>
                <div class="valor">${dados.clienteEmail}</div>
              </div>
            ` : ''}
            ${dados.clienteDocumento ? `
              <div class="linha">
                <div class="label">CPF/CNPJ:</div>
                <div class="valor">${dados.clienteDocumento}</div>
              </div>
            ` : ''}
          </div>
          
          <!-- Dados do Serviço -->
          <div class="secao">
            <div class="secao-titulo">🔧 DADOS DO SERVIÇO</div>
            <div class="linha">
              <div class="label">Equipamento:</div>
              <div class="valor">${dados.equipamento}</div>
            </div>
            <div class="linha">
              <div class="label">Descrição:</div>
              <div class="valor">${dados.descricao}</div>
            </div>
            <div class="linha">
              <div class="label">Data:</div>
              <div class="valor">${dataAtual}</div>
            </div>
          </div>
          
          <!-- Valores -->
          <div class="secao">
            <div class="secao-titulo">💰 VALORES</div>
            <div class="linha">
              <div class="label">Valor Original:</div>
              <div class="valor">${valorOriginalFormatado}</div>
            </div>
            ${dados.desconto && dados.desconto > 0 ? `
              <div class="linha">
                <div class="label">Desconto:</div>
                <div class="valor">- ${formatarMoeda(dados.desconto)}</div>
              </div>
            ` : ''}
            ${dados.acrescimo && dados.acrescimo > 0 ? `
              <div class="linha">
                <div class="label">Acréscimo:</div>
                <div class="valor">+ ${formatarMoeda(dados.acrescimo)}</div>
              </div>
            ` : ''}
            <div class="valor-destaque">
              <div class="label">VALOR TOTAL:</div>
              <div class="valor">${valorFormatado}</div>
            </div>
            <div class="linha" style="margin-top: 10px;">
              <div class="label">Forma de Pagamento:</div>
              <div class="valor"><strong>${dados.formaPagamento}</strong></div>
            </div>
          </div>
          
          <!-- Observações -->
          ${dados.observacoes ? `
            <div class="observacoes">
              <p><strong>📝 Observações:</strong></p>
              <p>${dados.observacoes}</p>
            </div>
          ` : ''}
          
          <!-- Garantia -->
          <div class="secao" style="background: #e8f4fd;">
            <div class="secao-titulo">🛡️ GARANTIA</div>
            <div class="linha">
              <div class="valor">Este serviço possui garantia de ${garantia} meses contra defeitos de execução, conforme Lei nº 8.078/90 (Código de Defesa do Consumidor).</div>
            </div>
          </div>
          
          <!-- Assinatura -->
          <div class="assinatura">
            <div class="assinatura-data">${config.cidade}, ${dataAtual}</div>
            <div class="assinatura-linha">
              <p>Assinatura do Cliente</p>
            </div>
          </div>
          
          <!-- Footer -->
          <div class="footer">
            <p>${mensagemRodape}</p>
            <p>Documento emitido por sistema eletrônico - Válido como comprovante</p>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Gerar HTML do resumo de recibos (múltiplos)
 */
export function gerarHtmlResumoRecibos(
  recibos: {
    numero: number;
    dados: DadosRecibo;
    data: string;
  }[],
  config: ConfiguracaoEmpresa,
  periodo: { inicio: Date; fim: Date }
): string {
  const valorTotal = recibos.reduce((sum, r) => sum + r.dados.valor, 0);
  
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Resumo de Recibos</title>
      <style>
        body {
          font-family: 'Courier New', Courier, monospace;
          padding: 40px;
          background: white;
        }
        .header {
          text-align: center;
          border-bottom: 2px solid #000;
          padding-bottom: 20px;
          margin-bottom: 30px;
        }
        .header h1 {
          font-size: 24px;
          margin-bottom: 10px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin: 20px 0;
        }
        th, td {
          border: 1px solid #ddd;
          padding: 10px;
          text-align: left;
        }
        th {
          background: #f5f5f5;
          font-weight: bold;
        }
        .total {
          text-align: right;
          font-size: 18px;
          font-weight: bold;
          margin-top: 20px;
          padding-top: 10px;
          border-top: 2px solid #000;
        }
        .footer {
          margin-top: 30px;
          text-align: center;
          font-size: 10px;
          color: #999;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>${config.nomeOficina}</h1>
        <p>CNPJ: ${config.cnpj}</p>
        <p>Período: ${formatarData(periodo.inicio)} a ${formatarData(periodo.fim)}</p>
      </div>
      
      <h3>Resumo de Recibos Emitidos</h3>
      
      <table>
        <thead>
          <tr>
            <th>Nº Recibo</th>
            <th>Data</th>
            <th>Cliente</th>
            <th>Equipamento</th>
            <th>Valor</th>
          </tr>
        </thead>
        <tbody>
          ${recibos.map(recibo => `
            <tr>
              <td>${formatarNumeroRecibo(recibo.numero)}</td>
              <td>${formatarData(new Date(recibo.data))}</td>
              <td>${recibo.dados.clienteNome}</td>
              <td>${recibo.dados.equipamento}</td>
              <td>${formatarMoeda(recibo.dados.valor)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      
      <div class="total">
        Total de Recibos: ${recibos.length}<br/>
        Valor Total: ${formatarMoeda(valorTotal)}
      </div>
      
      <div class="footer">
        <p>Relatório gerado automaticamente pelo sistema</p>
      </div>
    </body>
    </html>
  `;
}

// ============================================
// EXPORTAÇÃO DE PDF
// ============================================

/**
 * Gerar PDF do recibo e compartilhar
 */
export async function gerarECompartilharPDF(
  dados: DadosRecibo,
  config: ConfiguracaoEmpresa,
  numero: number
): Promise<boolean> {
  try {
    const html = gerarHtmlRecibo(dados, config, numero);
    const { uri } = await Print.printToFileAsync({ html });
    
    const isAvailable = await Sharing.isAvailableAsync();
    if (isAvailable) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: `Recibo ${formatarNumeroRecibo(numero)}`
      });
      return true;
    } else {
      console.log('Compartilhamento não disponível');
      return false;
    }
  } catch (error) {
    console.error('Erro ao gerar/compartilhar PDF:', error);
    return false;
  }
}

/**
 * Imprimir recibo diretamente
 */
export async function imprimirRecibo(
  dados: DadosRecibo,
  config: ConfiguracaoEmpresa,
  numero: number
): Promise<boolean> {
  try {
    const html = gerarHtmlRecibo(dados, config, numero);
    await Print.printAsync({ html });
    return true;
  } catch (error) {
    console.error('Erro ao imprimir:', error);
    return false;
  }
}

/**
 * Gerar resumo de recibos em PDF e compartilhar
 */
export async function gerarECompartilharResumoPDF(
  recibos: {
    numero: number;
    dados: DadosRecibo;
    data: string;
  }[],
  config: ConfiguracaoEmpresa,
  periodo: { inicio: Date; fim: Date }
): Promise<boolean> {
  try {
    const html = gerarHtmlResumoRecibos(recibos, config, periodo);
    const { uri } = await Print.printToFileAsync({ html });
    
    const isAvailable = await Sharing.isAvailableAsync();
    if (isAvailable) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Resumo de Recibos'
      });
      return true;
    }
    return false;
  } catch (error) {
    console.error('Erro ao gerar resumo:', error);
    return false;
  }
}

// ============================================
// FUNÇÕES AUXILIARES ADICIONAIS
// ============================================

/**
 * Verificar se pode compartilhar
 */
export async function podeCompartilhar(): Promise<boolean> {
  return await Sharing.isAvailableAsync();
}

/**
 * Visualizar PDF
 */
export async function visualizarPDF(html: string): Promise<void> {
  try {
    await Print.printAsync({ html });
  } catch (error) {
    console.error('Erro ao visualizar PDF:', error);
    throw error;
  }
}