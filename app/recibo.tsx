import { StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView, StatusBar, Alert, Modal, Share, KeyboardAvoidingView, Platform, FlatList, Switch, Image } from 'react-native';
import { useState, useEffect } from 'react';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { formatMoney, formatMoneyInput, parseMoney } from './utils/formatters';
import ImagePickerComponent from './components/ImagePickerComponent';
import { carregarConfiguracaoEmpresa, salvarConfiguracaoEmpresa, ConfiguracaoEmpresa } from './services/recibosStorage';

// ============================================
// FUNÇÃO DE FORMATAÇÃO DE TELEFONE
// ============================================

function formatarTelefone(texto: string) {
  let numeros = texto.replace(/\D/g, '');
  if (numeros.length > 11) {
    numeros = numeros.slice(0, 11);
  }
  
  let telefoneFormatado = '';
  if (numeros.length === 0) {
    telefoneFormatado = '';
  } else if (numeros.length <= 2) {
    telefoneFormatado = `(${numeros}`;
  } else if (numeros.length <= 7) {
    telefoneFormatado = `(${numeros.slice(0, 2)}) ${numeros.slice(2)}`;
  } else if (numeros.length <= 11) {
    telefoneFormatado = `(${numeros.slice(0, 2)}) ${numeros.slice(2, 7)}-${numeros.slice(7)}`;
  }
  
  return { formatado: telefoneFormatado, raw: numeros };
}

// ============================================
// TIPOS
// ============================================

type ItemRecibo = {
  id: string;
  descricao: string;
  valorUnitario: number;
  quantidade: number;
  total: number;
};

type DadosRecibo = {
  clienteNome: string;
  clienteTelefone: string;
  clienteTelefoneRaw: string;
  clienteEmail: string;
  itens: ItemRecibo[];
  observacoes: string;
  formaPagamento: string;
  desconto?: number;
  acrescimo?: number;
};

type ReciboGerado = {
  id: string;
  numero: number;
  dados: DadosRecibo;
  configEmpresa: ConfiguracaoEmpresa;
  data: string;
};

// ============================================
// CONFIGURAÇÕES PADRÃO
// ============================================

const FORMAS_PAGAMENTO = ['Dinheiro', 'PIX', 'Cartão de Débito', 'Cartão de Crédito', 'Transferência Bancária', 'Boleto'];

// ============================================
// TELA PRINCIPAL
// ============================================

export default function ReciboScreen() {
  const [configEmpresa, setConfigEmpresa] = useState<ConfiguracaoEmpresa | null>(null);
  const [modalConfigVisivel, setModalConfigVisivel] = useState(false);
  const [configEdit, setConfigEdit] = useState<ConfiguracaoEmpresa | null>(null);
  
  const [dadosRecibo, setDadosRecibo] = useState<DadosRecibo>({
    clienteNome: '',
    clienteTelefone: '',
    clienteTelefoneRaw: '',
    clienteEmail: '',
    itens: [{ id: Date.now().toString(), descricao: '', valorUnitario: 0, quantidade: 1, total: 0 }],
    observacoes: '',
    formaPagamento: 'Dinheiro',
    desconto: 0,
    acrescimo: 0
  });
  
  const [reciboGerado, setReciboGerado] = useState<ReciboGerado | null>(null);
  const [modalPreviewVisivel, setModalPreviewVisivel] = useState(false);
  const [ultimoNumeroRecibo, setUltimoNumeroRecibo] = useState(0);
  
  // Estados para modais de imagem
  const [modalLogoVisivel, setModalLogoVisivel] = useState(false);
  const [modalAssinaturaVisivel, setModalAssinaturaVisivel] = useState(false);

  // ============================================
  // CARREGAR DADOS INICIAIS
  // ============================================

  useEffect(() => {
    carregarConfiguracoes();
    carregarUltimoNumeroRecibo();
  }, []);

  const carregarConfiguracoes = async () => {
    const saved = await carregarConfiguracaoEmpresa();
    setConfigEmpresa(saved);
    setConfigEdit(saved);
  };

  const salvarConfiguracoes = async () => {
    if (configEdit) {
      await salvarConfiguracaoEmpresa(configEdit);
      setConfigEmpresa(configEdit);
      setModalConfigVisivel(false);
      Alert.alert('Sucesso', 'Configurações salvas!');
    }
  };

  const carregarUltimoNumeroRecibo = async () => {
    try {
      const saved = await AsyncStorage.getItem('@ultimo_numero_recibo');
      if (saved) {
        setUltimoNumeroRecibo(parseInt(saved));
      } else {
        setUltimoNumeroRecibo(0);
      }
    } catch (error) {
      console.error('Erro ao carregar número:', error);
    }
  };

  const salvarUltimoNumeroRecibo = async (numero: number) => {
    try {
      await AsyncStorage.setItem('@ultimo_numero_recibo', numero.toString());
    } catch (error) {
      console.error('Erro ao salvar número:', error);
    }
  };

  // ============================================
  // FUNÇÕES DOS ITENS
  // ============================================

  const adicionarItem = () => {
    setDadosRecibo(prev => ({
      ...prev,
      itens: [...prev.itens, { id: Date.now().toString(), descricao: '', valorUnitario: 0, quantidade: 1, total: 0 }]
    }));
  };

  const removerItem = (id: string) => {
    if (dadosRecibo.itens.length === 1) {
      Alert.alert('Atenção', 'Mantenha pelo menos um item no recibo');
      return;
    }
    setDadosRecibo(prev => ({
      ...prev,
      itens: prev.itens.filter(item => item.id !== id)
    }));
  };

  const atualizarItem = (id: string, campo: keyof ItemRecibo, valor: string | number) => {
    setDadosRecibo(prev => ({
      ...prev,
      itens: prev.itens.map(item => {
        if (item.id === id) {
          const updated = { ...item, [campo]: valor };
          if (campo === 'valorUnitario' || campo === 'quantidade') {
            updated.total = (typeof updated.valorUnitario === 'number' ? updated.valorUnitario : 0) * 
                           (typeof updated.quantidade === 'number' ? updated.quantidade : 1);
          }
          return updated;
        }
        return item;
      })
    }));
  };

  const handleValorUnitarioChange = (id: string, text: string) => {
    const formatted = formatMoneyInput(text);
    const valorNumerico = parseMoney(formatted);
    atualizarItem(id, 'valorUnitario', isNaN(valorNumerico) ? 0 : valorNumerico);
  };

  const handleQuantidadeChange = (id: string, text: string) => {
    const quantidade = parseFloat(text);
    atualizarItem(id, 'quantidade', isNaN(quantidade) ? 1 : quantidade);
  };

  const handleTelefoneChange = (text: string) => {
    const { formatado, raw } = formatarTelefone(text);
    setDadosRecibo(prev => ({
      ...prev,
      clienteTelefone: formatado,
      clienteTelefoneRaw: raw
    }));
  };

  const calcularSubtotal = () => {
    return dadosRecibo.itens.reduce((sum, item) => sum + item.total, 0);
  };

  const calcularTotal = () => {
    let total = calcularSubtotal();
    if (dadosRecibo.desconto) total -= dadosRecibo.desconto;
    if (dadosRecibo.acrescimo) total += dadosRecibo.acrescimo;
    return total;
  };

  const limparFormulario = () => {
    setDadosRecibo({
      clienteNome: '',
      clienteTelefone: '',
      clienteTelefoneRaw: '',
      clienteEmail: '',
      itens: [{ id: Date.now().toString(), descricao: '', valorUnitario: 0, quantidade: 1, total: 0 }],
      observacoes: '',
      formaPagamento: 'Dinheiro',
      desconto: 0,
      acrescimo: 0
    });
  };

  // ============================================
  // GERAR TEXTO PARA COMPARTILHAR
  // ============================================

  const gerarTextoRecibo = (dados: DadosRecibo, config: ConfiguracaoEmpresa, numero: number) => {
    const dataAtual = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
    const total = calcularTotal();
    
    let itensTexto = '';
    dados.itens.forEach((item, index) => {
      itensTexto += `${index + 1}. ${item.descricao || '-'}\n   Valor: ${formatMoney(item.valorUnitario)} | Qtd: ${item.quantidade} | Total: ${formatMoney(item.total)}\n`;
    });
    
    return `
${'='.repeat(50)}
${config.nomeOficina}
${'='.repeat(50)}
CNPJ: ${config.cnpj}
${config.endereco} - ${config.cidade}
Tel: ${config.telefone} | Email: ${config.email}
Motorícia: ${config.motorEcia} | Resp: ${config.responsavel}
${'='.repeat(50)}

RECIBO Nº ${String(numero).padStart(6, '0')}
Data: ${dataAtual}

${'-'.repeat(50)}
DADOS DO CLIENTE
${'-'.repeat(50)}
Nome: ${dados.clienteNome}
${dados.clienteTelefone ? `Telefone: ${dados.clienteTelefone}` : ''}
${dados.clienteEmail ? `E-mail: ${dados.clienteEmail}` : ''}

${'-'.repeat(50)}
ITENS DO RECIBO
${'-'.repeat(50)}
${itensTexto}
${'-'.repeat(50)}
RESUMO
${'-'.repeat(50)}
Subtotal: ${formatMoney(calcularSubtotal())}
${dados.desconto ? `Desconto: -${formatMoney(dados.desconto)}` : ''}
${dados.acrescimo ? `Acréscimo: +${formatMoney(dados.acrescimo)}` : ''}
Total: ${formatMoney(total)}

Forma de Pagamento: ${dados.formaPagamento}
${dados.observacoes ? `Observações: ${dados.observacoes}` : ''}

${config.cidade}, ${dataAtual}

${config.mensagemRodape || 'Este documento é um comprovante de pagamento'}

${'='.repeat(50)}
    `;
  };

  // ============================================
  // GERAR HTML PARA PDF - MODELO PADRÃO (Centralizado)
  // ============================================

  const gerarHTMLReciboPadrao = (dados: DadosRecibo, config: ConfiguracaoEmpresa, numero: number) => {
    const dataAtual = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
    const subtotal = calcularSubtotal();
    const total = calcularTotal();
    
    let itensHTML = '';
    dados.itens.forEach((item) => {
      itensHTML += `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #ddd;">${item.descricao || '-'}</td>
          <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right;">${formatMoney(item.valorUnitario)}</td>
          <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: center;">${item.quantidade} un</td>
          <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right;">${formatMoney(item.total)}</td>
        </tr>
      `;
    });
    
    const logoSrc = config.usarLogo && config.logo ? config.logo : '';
    const logoHTML = logoSrc ? `<img src="${logoSrc}" style="max-width: 200px; max-height: 80px; margin-bottom: 10px;" />` : `<div class="empresa-nome">${config.nomeOficina}</div>`;
    
    const assinaturaSrc = config.usarAssinatura && config.assinaturaEletronica ? config.assinaturaEletronica : '';
    const assinaturaHTML = assinaturaSrc ? 
      `<img src="${assinaturaSrc}" style="max-width: 200px; max-height: 60px; margin-top: 5px; margin-bottom: 5px;" />` : 
      `<div class="assinatura-linha">____________________</div>`;
    
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Recibo ${String(numero).padStart(6, '0')}</title>
        <style>
          body {
            font-family: 'Courier New', monospace;
            padding: 40px;
            max-width: 800px;
            margin: 0 auto;
            font-size: 12px;
          }
          .header { text-align: center; margin-bottom: 20px; border-bottom: 1px dashed #000; padding-bottom: 15px; }
          .empresa-nome { font-size: 18px; font-weight: bold; text-transform: uppercase; }
          .empresa-info { font-size: 10px; color: #555; }
          .recibo-info { text-align: center; margin: 20px 0; }
          .recibo-numero { font-size: 14px; font-weight: bold; }
          .cliente-info { margin: 20px 0; padding: 10px; background: #f5f5f5; }
          table { width: 100%; border-collapse: collapse; margin: 15px 0; }
          th { background: #e9ecef; padding: 10px; text-align: left; border-bottom: 1px solid #ddd; }
          .valor-final { font-size: 16px; font-weight: bold; text-align: right; margin-top: 15px; padding-top: 10px; border-top: 2px solid #000; }
          .pagamento { margin: 15px 0; padding: 10px; background: #f5f5f5; }
          .assinatura { margin-top: 40px; text-align: center; }
          .assinatura-linha { width: 60%; border-top: 1px solid #000; margin: 10px auto; }
          .footer { text-align: center; font-size: 9px; color: #999; margin-top: 30px; }
        </style>
      </head>
      <body>
        <div class="header">
          ${logoHTML}
          <div class="empresa-info">CNPJ: ${config.cnpj}</div>
          <div class="empresa-info">${config.endereco} - ${config.cidade}</div>
          <div class="empresa-info">Tel: ${config.telefone} | Email: ${config.email}</div>
          <div class="empresa-info">Motorícia: ${config.motorEcia} | Resp: ${config.responsavel}</div>
        </div>
        
        <div class="recibo-info">
          <div class="recibo-numero">RECIBO Nº ${String(numero).padStart(6, '0')}</div>
          <div>Data: ${dataAtual}</div>
        </div>
        
        <div class="cliente-info">
          <div><strong>Cliente:</strong> ${dados.clienteNome}</div>
          ${dados.clienteTelefone ? `<div><strong>Telefone:</strong> ${dados.clienteTelefone}</div>` : ''}
          ${dados.clienteEmail ? `<div><strong>E-mail:</strong> ${dados.clienteEmail}</div>` : ''}
        </div>
        
        <table><th>DESCRIÇÃO</th><th style="text-align: right;">VALOR</th><th style="text-align: center;">QTD</th><th style="text-align: right;">TOTAL</th></tr>
          <tbody>${itensHTML}</tbody>
        </table>
        
        <div style="text-align: right;">
          <div><strong>Subtotal:</strong> ${formatMoney(subtotal)}</div>
          ${dados.desconto && dados.desconto > 0 ? `<div><strong>Desconto:</strong> -${formatMoney(dados.desconto)}</div>` : ''}
          ${dados.acrescimo && dados.acrescimo > 0 ? `<div><strong>Acréscimo:</strong> +${formatMoney(dados.acrescimo)}</div>` : ''}
          <div class="valor-final"><strong>Valor Total:</strong> ${formatMoney(total)}</div>
        </div>
        
        <div class="pagamento">
          <div><strong>Forma de Pagamento:</strong> ${dados.formaPagamento}</div>
          ${dados.observacoes ? `<div><strong>Observações:</strong> ${dados.observacoes}</div>` : ''}
        </div>
        
        <div class="assinatura">
          <div>${config.cidade}, ${dataAtual}</div>
          ${assinaturaHTML}
          <div style="margin-top: 5px;">Assinatura</div>
        </div>
        
        <div class="footer">${config.mensagemRodape || 'Este documento é um comprovante de pagamento'}</div>
      </body>
      </html>
    `;
  };

  // ============================================
  // GERAR HTML PARA PDF - MODELO LATERAL
  // ============================================

  const gerarHTMLReciboLateral = (dados: DadosRecibo, config: ConfiguracaoEmpresa, numero: number) => {
    const dataAtual = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
    const subtotal = calcularSubtotal();
    const total = calcularTotal();
    
    let itensHTML = '';
    dados.itens.forEach((item) => {
      itensHTML += `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #ddd;">${item.descricao || '-'}</td>
          <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right;">${formatMoney(item.valorUnitario)}</td>
          <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: center;">${item.quantidade} un</td>
          <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right;">${formatMoney(item.total)}</td>
        </tr>
      `;
    });
    
    const logoSrc = config.usarLogo && config.logo ? config.logo : '';
    const logoHTML = logoSrc ? `<img src="${logoSrc}" style="max-width: 150px; max-height: 60px; margin-bottom: 10px;" />` : `<div class="empresa-nome">${config.nomeOficina}</div>`;
    
    const assinaturaSrc = config.usarAssinatura && config.assinaturaEletronica ? config.assinaturaEletronica : '';
    const assinaturaHTML = assinaturaSrc ? 
      `<img src="${assinaturaSrc}" style="max-width: 200px; max-height: 60px; margin-top: 5px; margin-bottom: 5px;" />` : 
      `<div class="assinatura-linha">____________________</div>`;
    
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Recibo ${String(numero).padStart(6, '0')}</title>
        <style>
          body {
            font-family: 'Courier New', monospace;
            padding: 40px;
            max-width: 1000px;
            margin: 0 auto;
            font-size: 12px;
          }
          .container { display: flex; gap: 30px; }
          .sidebar { width: 30%; background: #f5f5f5; padding: 15px; border-radius: 10px; }
          .content { width: 70%; }
          .empresa-nome { font-size: 16px; font-weight: bold; text-align: center; }
          .empresa-info { font-size: 10px; color: #555; margin-bottom: 5px; }
          .recibo-info { text-align: center; margin: 20px 0; }
          .recibo-numero { font-size: 14px; font-weight: bold; }
          .cliente-info { margin: 20px 0; padding: 10px; background: #f5f5f5; }
          table { width: 100%; border-collapse: collapse; margin: 15px 0; }
          th { background: #e9ecef; padding: 10px; text-align: left; border-bottom: 1px solid #ddd; }
          .valor-final { font-size: 16px; font-weight: bold; text-align: right; margin-top: 15px; padding-top: 10px; border-top: 2px solid #000; }
          .pagamento { margin: 15px 0; padding: 10px; background: #f5f5f5; }
          .assinatura { margin-top: 40px; text-align: center; }
          .assinatura-linha { width: 60%; border-top: 1px solid #000; margin: 10px auto; }
          .footer { text-align: center; font-size: 9px; color: #999; margin-top: 30px; }
          .separator { border-top: 1px dashed #ddd; margin: 15px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="sidebar">
            ${logoHTML}
            <div class="separator"></div>
            <div class="empresa-info"><strong>CNPJ:</strong> ${config.cnpj}</div>
            <div class="empresa-info"><strong>Endereço:</strong> ${config.endereco}</div>
            <div class="empresa-info"><strong>Cidade:</strong> ${config.cidade}</div>
            <div class="empresa-info"><strong>Telefone:</strong> ${config.telefone}</div>
            <div class="empresa-info"><strong>Email:</strong> ${config.email}</div>
            <div class="empresa-info"><strong>Motorícia:</strong> ${config.motorEcia}</div>
            <div class="empresa-info"><strong>Responsável:</strong> ${config.responsavel}</div>
          </div>
          
          <div class="content">
            <div class="recibo-info">
              <div class="recibo-numero">RECIBO Nº ${String(numero).padStart(6, '0')}</div>
              <div>Data: ${dataAtual}</div>
            </div>
            
            <div class="cliente-info">
              <div><strong>Cliente:</strong> ${dados.clienteNome}</div>
              ${dados.clienteTelefone ? `<div><strong>Telefone:</strong> ${dados.clienteTelefone}</div>` : ''}
              ${dados.clienteEmail ? `<div><strong>E-mail:</strong> ${dados.clienteEmail}</div>` : ''}
            </div>
            
            <table><thead><tr><th>DESCRIÇÃO</th><th style="text-align: right;">VALOR</th><th style="text-align: center;">QTD</th><th style="text-align: right;">TOTAL</th></tr></thead>
            <tbody>${itensHTML}</tbody></table>
            
            <div style="text-align: right;">
              <div><strong>Subtotal:</strong> ${formatMoney(subtotal)}</div>
              ${dados.desconto && dados.desconto > 0 ? `<div><strong>Desconto:</strong> -${formatMoney(dados.desconto)}</div>` : ''}
              ${dados.acrescimo && dados.acrescimo > 0 ? `<div><strong>Acréscimo:</strong> +${formatMoney(dados.acrescimo)}</div>` : ''}
              <div class="valor-final"><strong>Valor Total:</strong> ${formatMoney(total)}</div>
            </div>
            
            <div class="pagamento">
              <div><strong>Forma de Pagamento:</strong> ${dados.formaPagamento}</div>
              ${dados.observacoes ? `<div><strong>Observações:</strong> ${dados.observacoes}</div>` : ''}
            </div>
            
            <div class="assinatura">
              <div>${config.cidade}, ${dataAtual}</div>
              ${assinaturaHTML}
              <div style="margin-top: 5px;">Assinatura</div>
            </div>
            
            <div class="footer">${config.mensagemRodape || 'Este documento é um comprovante de pagamento'}</div>
          </div>
        </div>
      </body>
      </html>
    `;
  };

  // ============================================
  // GERAR PDF (ESCOLHE O MODELO)
  // ============================================

  const gerarPDF = async () => {
    if (!reciboGerado || !configEmpresa) return;
    
    let htmlContent;
    if (configEmpresa.modeloRecibo === 'lateral') {
      htmlContent = gerarHTMLReciboLateral(reciboGerado.dados, reciboGerado.configEmpresa, reciboGerado.numero);
    } else {
      htmlContent = gerarHTMLReciboPadrao(reciboGerado.dados, reciboGerado.configEmpresa, reciboGerado.numero);
    }
    
    try {
      const { uri } = await Print.printToFileAsync({ html: htmlContent });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Salvar Recibo PDF' });
    } catch (err) {
      console.error('Erro ao gerar PDF:', err);
      const errorMessage = err instanceof Error ? err.message : 'Erro desconhecido';
      Alert.alert('Erro', `Não foi possível gerar o PDF: ${errorMessage}`);
    }
  };

  const gerarRecibo = () => {
    if (!dadosRecibo.clienteNome.trim()) {
      Alert.alert('Atenção', 'Digite o nome do cliente!');
      return;
    }
    
    const itensValidos = dadosRecibo.itens.some(item => item.descricao.trim() && item.total > 0);
    if (!itensValidos) {
      Alert.alert('Atenção', 'Adicione pelo menos um item com descrição e valor!');
      return;
    }
    
    const novoNumero = ultimoNumeroRecibo + 1;
    const novoRecibo: ReciboGerado = {
      id: Date.now().toString(),
      numero: novoNumero,
      dados: { ...dadosRecibo, itens: [...dadosRecibo.itens] },
      configEmpresa: configEmpresa!,
      data: new Date().toISOString()
    };
    
    setReciboGerado(novoRecibo);
    setUltimoNumeroRecibo(novoNumero);
    salvarUltimoNumeroRecibo(novoNumero);
    setModalPreviewVisivel(true);
  };

  const compartilharTexto = async () => {
    if (!reciboGerado || !configEmpresa) return;
    
    const textoRecibo = gerarTextoRecibo(reciboGerado.dados, reciboGerado.configEmpresa, reciboGerado.numero);
    
    try {
      await Share.share({
        message: textoRecibo,
        title: `Recibo ${String(reciboGerado.numero).padStart(6, '0')}`
      });
    } catch (err) {
      console.error('Erro ao compartilhar:', err);
      const errorMessage = err instanceof Error ? err.message : 'Erro desconhecido';
      Alert.alert('Erro', `Não foi possível compartilhar o recibo: ${errorMessage}`);
    }
  };

  // ============================================
  // RENDERIZAÇÃO
  // ============================================

  const renderItemForm = ({ item, index }: { item: ItemRecibo; index: number }) => (
    <View key={item.id} style={styles.itemContainer}>
      <View style={styles.itemHeader}>
        <Text style={styles.itemNumero}>Item {index + 1}</Text>
        <TouchableOpacity style={styles.botaoRemoverItem} onPress={() => removerItem(item.id)}>
          <Text style={styles.botaoRemoverItemTexto}>🗑️ Remover</Text>
        </TouchableOpacity>
      </View>
      
      <TextInput
        style={styles.input}
        placeholder="Descrição do produto/serviço *"
        placeholderTextColor="#999"
        value={item.descricao}
        onChangeText={(text) => atualizarItem(item.id, 'descricao', text)}
      />
      
      <View style={styles.rowInputs}>
        <View style={styles.colInput}>
          <Text style={styles.labelPequeno}>Valor Unitário</Text>
          <TextInput
            style={styles.inputPequeno}
            placeholder="R$ 0,00"
            placeholderTextColor="#999"
            value={formatMoney(item.valorUnitario)}
            onChangeText={(text) => handleValorUnitarioChange(item.id, text)}
            keyboardType="numeric"
          />
        </View>
        <View style={styles.colInput}>
          <Text style={styles.labelPequeno}>Quantidade</Text>
          <TextInput
            style={styles.inputPequeno}
            placeholder="1"
            placeholderTextColor="#999"
            value={item.quantidade.toString()}
            onChangeText={(text) => handleQuantidadeChange(item.id, text)}
            keyboardType="numeric"
          />
        </View>
        <View style={styles.colInputTotal}>
          <Text style={styles.labelPequeno}>Total</Text>
          <Text style={styles.totalItem}>{formatMoney(item.total)}</Text>
        </View>
      </View>
    </View>
  );

  if (!configEmpresa) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Carregando...</Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
      <KeyboardAvoidingView 
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <View style={styles.container}>
          
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.botaoVoltar}>
              <Text style={styles.botaoVoltarTexto}>←</Text>
            </TouchableOpacity>
            <Text style={styles.titulo}>Recibo</Text>
            <TouchableOpacity style={styles.botaoConfig} onPress={() => { setConfigEdit(configEmpresa); setModalConfigVisivel(true); }}>
              <Text style={styles.botaoConfigTexto}>⚙️</Text>
            </TouchableOpacity>
          </View>

          <FlatList
            data={dadosRecibo.itens}
            keyExtractor={(item) => item.id}
            renderItem={renderItemForm}
            ListHeaderComponent={
              <>
                <View style={styles.card}>
                  <Text style={styles.cardTitulo}>👤 Dados do Cliente</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Nome do Cliente *"
                    placeholderTextColor="#999"
                    value={dadosRecibo.clienteNome}
                    onChangeText={(text) => setDadosRecibo(prev => ({ ...prev, clienteNome: text }))}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="(  ) 9 9999-9999"
                    placeholderTextColor="#999"
                    value={dadosRecibo.clienteTelefone}
                    onChangeText={handleTelefoneChange}
                    keyboardType="numeric"
                    maxLength={15}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="E-mail (opcional)"
                    placeholderTextColor="#999"
                    value={dadosRecibo.clienteEmail}
                    onChangeText={(text) => setDadosRecibo(prev => ({ ...prev, clienteEmail: text }))}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>

                <View style={styles.card}>
                  <TouchableOpacity style={styles.botaoAdicionarItem} onPress={adicionarItem}>
                    <Text style={styles.botaoAdicionarItemTexto}>+ Adicionar Item</Text>
                  </TouchableOpacity>
                </View>
              </>
            }
            ListFooterComponent={
              <>
                <View style={styles.card}>
                  <Text style={styles.cardTitulo}>💰 Resumo</Text>
                  
                  <View style={styles.resumoLinha}>
                    <Text style={styles.resumoLabel}>Subtotal:</Text>
                    <Text style={styles.resumoValor}>{formatMoney(calcularSubtotal())}</Text>
                  </View>
                  
                  <View style={styles.resumoLinha}>
                    <Text style={styles.resumoLabel}>Desconto:</Text>
                    <TextInput
                      style={styles.inputDesconto}
                      placeholder="R$ 0,00"
                      value={formatMoney(dadosRecibo.desconto || 0)}
                      onChangeText={(text) => {
                        const valor = parseMoney(formatMoneyInput(text));
                        setDadosRecibo(prev => ({ ...prev, desconto: isNaN(valor) ? 0 : valor }));
                      }}
                      keyboardType="numeric"
                    />
                  </View>
                  
                  <View style={styles.resumoLinha}>
                    <Text style={styles.resumoLabel}>Acréscimo:</Text>
                    <TextInput
                      style={styles.inputDesconto}
                      placeholder="R$ 0,00"
                      value={formatMoney(dadosRecibo.acrescimo || 0)}
                      onChangeText={(text) => {
                        const valor = parseMoney(formatMoneyInput(text));
                        setDadosRecibo(prev => ({ ...prev, acrescimo: isNaN(valor) ? 0 : valor }));
                      }}
                      keyboardType="numeric"
                    />
                  </View>
                  
                  <View style={styles.resumoLinhaTotal}>
                    <Text style={styles.resumoLabelTotal}>TOTAL:</Text>
                    <Text style={styles.resumoValorTotal}>{formatMoney(calcularTotal())}</Text>
                  </View>
                </View>

                <View style={styles.card}>
                  <Text style={styles.cardTitulo}>💳 Pagamento</Text>
                  
                  <View style={styles.pagamentoContainer}>
                    {FORMAS_PAGAMENTO.map((forma) => (
                      <TouchableOpacity
                        key={forma}
                        style={[styles.opcaoPagamento, dadosRecibo.formaPagamento === forma && styles.opcaoPagamentoAtiva]}
                        onPress={() => setDadosRecibo(prev => ({ ...prev, formaPagamento: forma }))}
                      >
                        <Text style={[styles.opcaoPagamentoTexto, dadosRecibo.formaPagamento === forma && styles.opcaoPagamentoTextoAtivo]}>
                          {forma}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  
                  <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="Observações (opcional)"
                    placeholderTextColor="#999"
                    value={dadosRecibo.observacoes}
                    onChangeText={(text) => setDadosRecibo(prev => ({ ...prev, observacoes: text }))}
                    multiline
                    numberOfLines={2}
                  />
                </View>

                <View style={styles.botoesContainer}>
                  <TouchableOpacity style={styles.botaoLimpar} onPress={limparFormulario}>
                    <Text style={styles.botaoLimparTexto}>🗑️ Limpar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.botaoGerar} onPress={gerarRecibo}>
                    <Text style={styles.botaoGerarTexto}>👁️ Visualizar Recibo</Text>
                  </TouchableOpacity>
                </View>
              </>
            }
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          />

          {/* MODAL - CONFIGURAÇÕES DA EMPRESA */}
          <Modal visible={modalConfigVisivel} animationType="slide" transparent>
            <View style={styles.modalContainer}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitulo}>Configurações da Empresa</Text>
                  <TouchableOpacity onPress={() => setModalConfigVisivel(false)}>
                    <Text style={styles.modalFechar}>✗</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView>
                  <Text style={styles.labelConfig}>Nome da Oficina</Text>
                  <TextInput style={styles.inputConfig} value={configEdit?.nomeOficina} onChangeText={(text) => setConfigEdit(prev => prev ? { ...prev, nomeOficina: text } : null)} />
                  <Text style={styles.labelConfig}>CNPJ</Text>
                  <TextInput style={styles.inputConfig} value={configEdit?.cnpj} onChangeText={(text) => setConfigEdit(prev => prev ? { ...prev, cnpj: text } : null)} />
                  <Text style={styles.labelConfig}>Endereço</Text>
                  <TextInput style={styles.inputConfig} value={configEdit?.endereco} onChangeText={(text) => setConfigEdit(prev => prev ? { ...prev, endereco: text } : null)} />
                  <Text style={styles.labelConfig}>Cidade/UF</Text>
                  <TextInput style={styles.inputConfig} value={configEdit?.cidade} onChangeText={(text) => setConfigEdit(prev => prev ? { ...prev, cidade: text } : null)} />
                  <Text style={styles.labelConfig}>Telefone</Text>
                  <TextInput style={styles.inputConfig} value={configEdit?.telefone} onChangeText={(text) => setConfigEdit(prev => prev ? { ...prev, telefone: text } : null)} />
                  <Text style={styles.labelConfig}>E-mail</Text>
                  <TextInput style={styles.inputConfig} value={configEdit?.email} onChangeText={(text) => setConfigEdit(prev => prev ? { ...prev, email: text } : null)} keyboardType="email-address" autoCapitalize="none" />
                  <Text style={styles.labelConfig}>Responsável</Text>
                  <TextInput style={styles.inputConfig} value={configEdit?.responsavel} onChangeText={(text) => setConfigEdit(prev => prev ? { ...prev, responsavel: text } : null)} />
                  <Text style={styles.labelConfig}>Motorícia / Registro</Text>
                  <TextInput style={styles.inputConfig} value={configEdit?.motorEcia} onChangeText={(text) => setConfigEdit(prev => prev ? { ...prev, motorEcia: text } : null)} />
                  <Text style={styles.labelConfig}>Mensagem do Rodapé</Text>
                  <TextInput style={[styles.inputConfig, styles.textAreaConfig]} value={configEdit?.mensagemRodape} onChangeText={(text) => setConfigEdit(prev => prev ? { ...prev, mensagemRodape: text } : null)} multiline />
                  
                  <Text style={styles.labelConfig}>📄 Modelo do Recibo</Text>
                  <View style={styles.modeloContainer}>
                    <TouchableOpacity 
                      style={[styles.modeloOpcao, configEdit?.modeloRecibo === 'padrao' && styles.modeloOpcaoAtivo]}
                      onPress={() => setConfigEdit(prev => prev ? { ...prev, modeloRecibo: 'padrao' } : null)}
                    >
                      <Text style={[styles.modeloOpcaoTexto, configEdit?.modeloRecibo === 'padrao' && styles.modeloOpcaoTextoAtivo]}>
                        📐 Modelo Padrão
                      </Text>
                      <Text style={styles.modeloOpcaoDescricao}>Informações centralizadas no topo</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                      style={[styles.modeloOpcao, configEdit?.modeloRecibo === 'lateral' && styles.modeloOpcaoAtivo]}
                      onPress={() => setConfigEdit(prev => prev ? { ...prev, modeloRecibo: 'lateral' } : null)}
                    >
                      <Text style={[styles.modeloOpcaoTexto, configEdit?.modeloRecibo === 'lateral' && styles.modeloOpcaoTextoAtivo]}>
                        📑 Modelo Lateral
                      </Text>
                      <Text style={styles.modeloOpcaoDescricao}>Informações da loja na lateral</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.labelConfig}>🖼️ Imagens</Text>
                  
                  <View style={styles.switchContainer}>
                    <Text style={styles.labelConfigPequeno}>Usar logo da oficina:</Text>
                    <Switch
                      value={configEdit?.usarLogo || false}
                      onValueChange={(value) => setConfigEdit(prev => prev ? { ...prev, usarLogo: value } : null)}
                      trackColor={{ false: '#ddd', true: '#28a745' }}
                    />
                  </View>

                  <TouchableOpacity style={styles.botaoImagem} onPress={() => setModalLogoVisivel(true)}>
                    <Text style={styles.botaoImagemTexto}>
                      {configEdit?.logo ? '✏️ Alterar Logo' : '+ Adicionar Logo'}
                    </Text>
                    <Text style={styles.botaoImagemDescricao}>Logo aparece no topo do recibo</Text>
                  </TouchableOpacity>

                  <View style={styles.divisor} />

                  <View style={styles.switchContainer}>
                    <Text style={styles.labelConfigPequeno}>Usar assinatura eletrônica:</Text>
                    <Switch
                      value={configEdit?.usarAssinatura || false}
                      onValueChange={(value) => setConfigEdit(prev => prev ? { ...prev, usarAssinatura: value } : null)}
                      trackColor={{ false: '#ddd', true: '#28a745' }}
                    />
                  </View>

                  <TouchableOpacity style={styles.botaoImagem} onPress={() => setModalAssinaturaVisivel(true)}>
                    <Text style={styles.botaoImagemTexto}>
                      {configEdit?.assinaturaEletronica ? '✏️ Alterar Assinatura' : '+ Adicionar Assinatura'}
                    </Text>
                    <Text style={styles.botaoImagemDescricao}>Assinatura aparece no final do recibo</Text>
                  </TouchableOpacity>
                </ScrollView>
                <TouchableOpacity style={styles.botaoSalvarConfig} onPress={salvarConfiguracoes}>
                  <Text style={styles.botaoSalvarConfigTexto}>Salvar Configurações</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

          {/* MODAL - PREVIEW DO RECIBO */}
          <Modal visible={modalPreviewVisivel} animationType="slide" transparent onRequestClose={() => setModalPreviewVisivel(false)}>
            <View style={styles.modalContainerPreview}>
              <View style={styles.modalContentPreview}>
                <View style={styles.modalHeaderPreview}>
                  <Text style={styles.modalTitulo}>Prévia do Recibo</Text>
                  <TouchableOpacity onPress={() => setModalPreviewVisivel(false)}>
                    <Text style={styles.modalFechar}>✗</Text>
                  </TouchableOpacity>
                </View>
                
                <ScrollView style={styles.previewScroll}>
                  <View style={styles.previewRecibo}>
                    {configEmpresa.modeloRecibo === 'lateral' ? (
                      // Preview do modelo lateral
                      <View style={styles.previewLateralContainer}>
                        <View style={styles.previewSidebar}>
                          {configEmpresa.usarLogo && configEmpresa.logo ? (
                            <Image source={{ uri: configEmpresa.logo }} style={styles.previewLogoLateral} resizeMode="contain" />
                          ) : (
                            <Text style={styles.previewEmpresaLateral}>{configEmpresa.nomeOficina}</Text>
                          )}
                          <View style={styles.previewSeparador} />
                          <Text style={styles.previewInfoLateral}>CNPJ: {configEmpresa.cnpj}</Text>
                          <Text style={styles.previewInfoLateral}>{configEmpresa.endereco}</Text>
                          <Text style={styles.previewInfoLateral}>{configEmpresa.cidade}</Text>
                          <Text style={styles.previewInfoLateral}>Tel: {configEmpresa.telefone}</Text>
                          <Text style={styles.previewInfoLateral}>Email: {configEmpresa.email}</Text>
                          <Text style={styles.previewInfoLateral}>Resp: {configEmpresa.responsavel}</Text>
                        </View>
                        <View style={styles.previewContent}>
                          <Text style={styles.previewNumero}>RECIBO Nº {String(ultimoNumeroRecibo + 1).padStart(6, '0')}</Text>
                          <Text style={styles.previewDataLateral}>Data: {new Date().toLocaleDateString('pt-BR')}</Text>
                          
                          <View style={styles.previewClienteLateral}>
                            <Text style={styles.previewLabelLateral}>Cliente:</Text>
                            <Text style={styles.previewValorLateral}>{dadosRecibo.clienteNome}</Text>
                          </View>
                          
                          <View style={styles.previewTabela}>
                            <View style={styles.previewTabelaHeader}>
                              <Text style={[styles.previewTabelaCelula, styles.previewDescricao]}>DESCRIÇÃO</Text>
                              <Text style={[styles.previewTabelaCelula, styles.previewValorUnitario]}>VALOR</Text>
                              <Text style={[styles.previewTabelaCelula, styles.previewQuantidade]}>QTD</Text>
                              <Text style={[styles.previewTabelaCelula, styles.previewTotalItem]}>TOTAL</Text>
                            </View>
                            {dadosRecibo.itens.map((item) => (
                              <View key={item.id} style={styles.previewTabelaLinha}>
                                <Text style={[styles.previewTabelaCelula, styles.previewDescricao]}>{item.descricao || '-'}</Text>
                                <Text style={[styles.previewTabelaCelula, styles.previewValorUnitario]}>{formatMoney(item.valorUnitario)}</Text>
                                <Text style={[styles.previewTabelaCelula, styles.previewQuantidade]}>{item.quantidade} un</Text>
                                <Text style={[styles.previewTabelaCelula, styles.previewTotalItem]}>{formatMoney(item.total)}</Text>
                              </View>
                            ))}
                          </View>
                          
                          <View style={styles.previewTotais}>
                            <Text>Subtotal: {formatMoney(calcularSubtotal())}</Text>
                            {dadosRecibo.desconto ? <Text>Desconto: -{formatMoney(dadosRecibo.desconto)}</Text> : null}
                            <Text style={styles.previewTotalFinal}>Valor Total: {formatMoney(calcularTotal())}</Text>
                          </View>
                          
                          <View style={styles.previewPagamentoLateral}>
                            <Text>Forma de Pagamento: {dadosRecibo.formaPagamento}</Text>
                          </View>
                          
                          <View style={styles.previewAssinaturaLateral}>
                            <View style={styles.previewLinhaAssinatura} />
                            {configEmpresa.usarAssinatura && configEmpresa.assinaturaEletronica ? (
                              <Image source={{ uri: configEmpresa.assinaturaEletronica }} style={styles.previewAssinaturaImagem} resizeMode="contain" />
                            ) : (
                              <Text style={styles.previewAssinaturaTexto}>Assinatura</Text>
                            )}
                            <Text style={styles.previewDataLocal}>{configEmpresa.cidade}, {new Date().toLocaleDateString('pt-BR')}</Text>
                          </View>
                        </View>
                      </View>
                    ) : (
                      // Preview do modelo padrão
                      <>
                        {configEmpresa.usarLogo && configEmpresa.logo ? (
                          <Image source={{ uri: configEmpresa.logo }} style={styles.previewLogo} resizeMode="contain" />
                        ) : (
                          <Text style={styles.previewEmpresa}>{configEmpresa.nomeOficina}</Text>
                        )}
                        <Text style={styles.previewEmpresaInfo}>CNPJ: {configEmpresa.cnpj}</Text>
                        <Text style={styles.previewEmpresaInfo}>{configEmpresa.endereco} - {configEmpresa.cidade}</Text>
                        <Text style={styles.previewEmpresaInfo}>Tel: {configEmpresa.telefone} | Email: {configEmpresa.email}</Text>
                        <Text style={styles.previewEmpresaInfo}>Motorícia: {configEmpresa.motorEcia} | Resp: {configEmpresa.responsavel}</Text>
                        <Text style={styles.previewNumero}>RECIBO Nº {String(ultimoNumeroRecibo + 1).padStart(6, '0')}</Text>
                        <Text style={styles.previewData}>Data: {new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}</Text>
                        
                        <View style={styles.previewCliente}>
                          <Text style={styles.previewLabel}>Cliente:</Text>
                          <Text style={styles.previewValor}>{dadosRecibo.clienteNome}</Text>
                          {dadosRecibo.clienteTelefone ? <Text style={styles.previewValor}>📞 {dadosRecibo.clienteTelefone}</Text> : null}
                        </View>
                        
                        <View style={styles.previewTabela}>
                          <View style={styles.previewTabelaHeader}>
                            <Text style={[styles.previewTabelaCelula, styles.previewDescricao]}>DESCRIÇÃO</Text>
                            <Text style={[styles.previewTabelaCelula, styles.previewValorUnitario]}>VALOR</Text>
                            <Text style={[styles.previewTabelaCelula, styles.previewQuantidade]}>QTD</Text>
                            <Text style={[styles.previewTabelaCelula, styles.previewTotalItem]}>TOTAL</Text>
                          </View>
                          {dadosRecibo.itens.map((item) => (
                            <View key={item.id} style={styles.previewTabelaLinha}>
                              <Text style={[styles.previewTabelaCelula, styles.previewDescricao]}>{item.descricao || '-'}</Text>
                              <Text style={[styles.previewTabelaCelula, styles.previewValorUnitario]}>{formatMoney(item.valorUnitario)}</Text>
                              <Text style={[styles.previewTabelaCelula, styles.previewQuantidade]}>{item.quantidade} un</Text>
                              <Text style={[styles.previewTabelaCelula, styles.previewTotalItem]}>{formatMoney(item.total)}</Text>
                            </View>
                          ))}
                        </View>
                        
                        <View style={styles.previewTotais}>
                          <Text>Subtotal: {formatMoney(calcularSubtotal())}</Text>
                          {dadosRecibo.desconto ? <Text>Desconto: -{formatMoney(dadosRecibo.desconto)}</Text> : null}
                          {dadosRecibo.acrescimo ? <Text>Acréscimo: +{formatMoney(dadosRecibo.acrescimo)}</Text> : null}
                          <Text style={styles.previewTotalFinal}>Valor Total: {formatMoney(calcularTotal())}</Text>
                        </View>
                        
                        <View style={styles.previewPagamento}>
                          <Text>Forma de Pagamento: {dadosRecibo.formaPagamento}</Text>
                          {dadosRecibo.observacoes ? <Text>Obs: {dadosRecibo.observacoes}</Text> : null}
                        </View>
                        
                        <View style={styles.previewAssinatura}>
                          <View style={styles.previewLinhaAssinatura} />
                          {configEmpresa.usarAssinatura && configEmpresa.assinaturaEletronica ? (
                            <>
                              <Image source={{ uri: configEmpresa.assinaturaEletronica }} style={styles.previewAssinaturaImagem} resizeMode="contain" />
                              <Text style={styles.previewAssinaturaTexto}>Assinatura</Text>
                            </>
                          ) : (
                            <Text style={styles.previewAssinaturaTexto}>Assinatura</Text>
                          )}
                          <Text style={styles.previewDataLocal}>{configEmpresa.cidade}, {new Date().toLocaleDateString('pt-BR')}</Text>
                        </View>
                        
                        <Text style={styles.previewRodape}>{configEmpresa.mensagemRodape}</Text>
                      </>
                    )}
                  </View>
                </ScrollView>
                
                <View style={styles.botoesPreview}>
                  <TouchableOpacity style={styles.botaoPDF} onPress={gerarPDF}>
                    <Text style={styles.botaoPreviewTexto}>📄 PDF</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.botaoCompartilhar} onPress={compartilharTexto}>
                    <Text style={styles.botaoPreviewTexto}>📤 Texto</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>

          <ImagePickerComponent
            visible={modalLogoVisivel}
            onClose={() => setModalLogoVisivel(false)}
            onSave={(base64) => setConfigEdit(prev => prev ? { ...prev, logo: base64 } : null)}
            currentImage={configEdit?.logo}
            title="🏢 Logo da Oficina"
            subtitle="Adicione a logo da sua empresa"
          />

          <ImagePickerComponent
            visible={modalAssinaturaVisivel}
            onClose={() => setModalAssinaturaVisivel(false)}
            onSave={(base64) => setConfigEdit(prev => prev ? { ...prev, assinaturaEletronica: base64 } : null)}
            currentImage={configEdit?.assinaturaEletronica}
            title="✍️ Assinatura"
            subtitle="Adicione sua assinatura digital"
          />

        </View>
      </KeyboardAvoidingView>
    </>
  );
}

// ============================================
// ESTILOS
// ============================================

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5', padding: 16 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f5f5f5' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  botaoVoltar: { paddingVertical: 8, paddingHorizontal: 8, minWidth: 44, alignItems: 'center' },
  botaoVoltarTexto: { fontSize: 20, color: '#20c997', fontWeight: 'bold' },
  titulo: { fontSize: 20, fontWeight: 'bold', color: '#333', textAlign: 'center' },
  botaoConfig: { backgroundColor: '#6c757d', width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  botaoConfigTexto: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  scrollContent: { paddingBottom: 20 },
  card: { backgroundColor: 'white', borderRadius: 12, padding: 15, marginBottom: 15, elevation: 2 },
  cardTitulo: { fontSize: 18, fontWeight: 'bold', color: '#333', marginBottom: 15 },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 10, fontSize: 16, backgroundColor: '#fff' },
  itemContainer: { backgroundColor: '#f9f9f9', borderRadius: 10, padding: 12, marginBottom: 15, borderWidth: 1, borderColor: '#eee' },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  itemNumero: { fontSize: 14, fontWeight: 'bold', color: '#20c997' },
  botaoRemoverItem: { backgroundColor: '#dc3545', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  botaoRemoverItemTexto: { color: 'white', fontSize: 10, fontWeight: 'bold' },
  rowInputs: { flexDirection: 'row', gap: 10 },
  colInput: { flex: 2 },
  colInputTotal: { flex: 2, justifyContent: 'center', alignItems: 'flex-end' },
  labelPequeno: { fontSize: 12, color: '#666', marginBottom: 4 },
  inputPequeno: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 10, fontSize: 14, backgroundColor: '#fff' },
  totalItem: { fontSize: 16, fontWeight: 'bold', color: '#28a745' },
  botaoAdicionarItem: { backgroundColor: '#28a745', padding: 12, borderRadius: 8, alignItems: 'center' },
  botaoAdicionarItemTexto: { color: 'white', fontWeight: 'bold', fontSize: 14 },
  resumoLinha: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  resumoLabel: { fontSize: 14, color: '#666' },
  resumoValor: { fontSize: 14, fontWeight: 'bold', color: '#333' },
  inputDesconto: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 8, width: 120, textAlign: 'right', fontSize: 14 },
  resumoLinhaTotal: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#ddd' },
  resumoLabelTotal: { fontSize: 16, fontWeight: 'bold', color: '#333' },
  resumoValorTotal: { fontSize: 18, fontWeight: 'bold', color: '#20c997' },
  pagamentoContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 15 },
  opcaoPagamento: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, backgroundColor: '#e9ecef' },
  opcaoPagamentoAtiva: { backgroundColor: '#28a745' },
  opcaoPagamentoTexto: { fontSize: 12, color: '#666' },
  opcaoPagamentoTextoAtivo: { color: 'white', fontWeight: 'bold' },
  textArea: { height: 60, textAlignVertical: 'top' },
  botoesContainer: { flexDirection: 'row', gap: 10, marginBottom: 30 },
  botaoLimpar: { flex: 1, backgroundColor: '#dc3545', padding: 14, borderRadius: 8, alignItems: 'center' },
  botaoLimparTexto: { color: 'white', fontWeight: 'bold' },
  botaoGerar: { flex: 2, backgroundColor: '#20c997', padding: 14, borderRadius: 8, alignItems: 'center' },
  botaoGerarTexto: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  modalContainer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContainerPreview: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: 'white', borderRadius: 20, width: '90%', maxHeight: '80%', overflow: 'hidden' },
  modalContentPreview: { backgroundColor: 'white', borderRadius: 20, width: '95%', height: '90%', overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderBottomColor: '#eee' },
  modalHeaderPreview: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderBottomColor: '#eee' },
  modalTitulo: { fontSize: 18, fontWeight: 'bold', color: '#333' },
  modalFechar: { fontSize: 24, color: '#999', padding: 5 },
  labelConfig: { fontSize: 12, fontWeight: 'bold', color: '#666', marginLeft: 10, marginTop: 10 },
  inputConfig: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, margin: 10, fontSize: 14 },
  textAreaConfig: { height: 60, textAlignVertical: 'top' },
  botaoSalvarConfig: { backgroundColor: '#28a745', padding: 14, margin: 15, borderRadius: 8, alignItems: 'center' },
  botaoSalvarConfigTexto: { color: 'white', fontWeight: 'bold' },
  previewScroll: { flex: 1, padding: 20 },
  previewRecibo: { backgroundColor: 'white', borderWidth: 1, borderColor: '#ddd', padding: 20, borderRadius: 8 },
  previewEmpresa: { fontSize: 16, fontWeight: 'bold', textAlign: 'center', marginBottom: 5 },
  previewEmpresaInfo: { fontSize: 9, textAlign: 'center', color: '#666' },
  previewLogo: { width: '100%', height: 80, marginBottom: 10 },
  previewNumero: { fontSize: 14, fontWeight: 'bold', textAlign: 'center', marginTop: 15 },
  previewData: { fontSize: 12, textAlign: 'center', color: '#666', marginBottom: 15 },
  previewCliente: { backgroundColor: '#f5f5f5', padding: 10, borderRadius: 8, marginBottom: 15 },
  previewLabel: { fontSize: 12, fontWeight: 'bold', color: '#666' },
  previewValor: { fontSize: 14, color: '#333' },
  previewTabela: { marginVertical: 15 },
  previewTabelaHeader: { flexDirection: 'row', backgroundColor: '#e9ecef', padding: 8, borderRadius: 4 },
  previewTabelaLinha: { flexDirection: 'row', padding: 8, borderBottomWidth: 1, borderBottomColor: '#eee' },
  previewTabelaCelula: { fontSize: 10 },
  previewDescricao: { flex: 4 },
  previewValorUnitario: { flex: 2, textAlign: 'right' },
  previewQuantidade: { flex: 1.5, textAlign: 'center' },
  previewTotalItem: { flex: 2, textAlign: 'right' },
  previewTotais: { alignItems: 'flex-end', marginTop: 15, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#ddd' },
  previewTotalFinal: { fontSize: 16, fontWeight: 'bold', color: '#28a745', marginTop: 5 },
  previewPagamento: { marginTop: 15, padding: 10, backgroundColor: '#f5f5f5', borderRadius: 8 },
  previewAssinatura: { marginTop: 30, alignItems: 'center' },
  previewLinhaAssinatura: { width: '80%', borderBottomWidth: 1, borderBottomColor: '#000', marginVertical: 10 },
  previewAssinaturaImagem: { width: 200, height: 60, marginVertical: 5 },
  previewAssinaturaTexto: { fontSize: 10, color: '#666' },
  previewDataLocal: { fontSize: 10, color: '#666', marginTop: 5 },
  previewRodape: { marginTop: 15, textAlign: 'center', fontSize: 10, color: '#999', fontStyle: 'italic' },
  botoesPreview: { flexDirection: 'row', gap: 10, padding: 15, borderTopWidth: 1, borderTopColor: '#eee' },
  botaoPDF: { flex: 1, backgroundColor: '#dc3545', padding: 12, borderRadius: 8, alignItems: 'center' },
  botaoCompartilhar: { flex: 1, backgroundColor: '#28a745', padding: 12, borderRadius: 8, alignItems: 'center' },
  botaoPreviewTexto: { color: 'white', fontWeight: 'bold' },
  switchContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 10, marginVertical: 10 },
  labelConfigPequeno: { fontSize: 14, color: '#555' },
  botaoImagem: { backgroundColor: '#e9ecef', padding: 12, borderRadius: 8, alignItems: 'center', marginVertical: 5, marginHorizontal: 10 },
  botaoImagemTexto: { fontSize: 14, fontWeight: 'bold', color: '#333' },
  botaoImagemDescricao: { fontSize: 11, color: '#666', marginTop: 4 },
  divisor: { height: 1, backgroundColor: '#ddd', marginVertical: 15 },
  modeloContainer: { flexDirection: 'row', gap: 10, marginHorizontal: 10, marginVertical: 10 },
  modeloOpcao: { flex: 1, backgroundColor: '#e9ecef', padding: 12, borderRadius: 8, alignItems: 'center' },
  modeloOpcaoAtivo: { backgroundColor: '#007BFF' },
  modeloOpcaoTexto: { fontSize: 14, fontWeight: 'bold', color: '#333' },
  modeloOpcaoTextoAtivo: { color: 'white' },
  modeloOpcaoDescricao: { fontSize: 10, color: '#666', marginTop: 4, textAlign: 'center' },
  // Estilos do modelo lateral para preview
  previewLateralContainer: { flexDirection: 'row', gap: 15 },
  previewSidebar: { width: '35%', backgroundColor: '#f5f5f5', padding: 10, borderRadius: 8 },
  previewLogoLateral: { width: '100%', height: 60, marginBottom: 10 },
  previewEmpresaLateral: { fontSize: 14, fontWeight: 'bold', textAlign: 'center', marginBottom: 10 },
  previewSeparador: { borderTopWidth: 1, borderTopColor: '#ddd', marginVertical: 10 },
  previewInfoLateral: { fontSize: 9, color: '#666', marginBottom: 4 },
  previewContent: { width: '65%' },
  previewDataLateral: { fontSize: 12, textAlign: 'center', color: '#666', marginBottom: 10 },
  previewClienteLateral: { backgroundColor: '#f5f5f5', padding: 8, borderRadius: 8, marginBottom: 10 },
  previewLabelLateral: { fontSize: 11, fontWeight: 'bold', color: '#666' },
  previewValorLateral: { fontSize: 12, color: '#333' },
  previewPagamentoLateral: { marginTop: 10, padding: 8, backgroundColor: '#f5f5f5', borderRadius: 8 },
  previewAssinaturaLateral: { marginTop: 20, alignItems: 'center' },
});