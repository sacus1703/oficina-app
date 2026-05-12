import React from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Modal, Share } from 'react-native';
import * as Sharing from 'expo-sharing';

// Formatar moeda local
function formatMoneyLocal(valor: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(valor);
}

type ConfiguracaoEmpresaPreview = {
  nomeOficina: string;
  cnpj: string;
  endereco: string;
  telefone: string;
  email: string;
  responsavel: string;
  motorEcia: string;
  cidade: string;
  garantiaMeses?: number;
};

type DadosReciboPreview = {
  clienteNome: string;
  clienteTelefone: string;
  clienteEmail: string;
  equipamento: string;
  descricao: string;
  valor: number;
  formaPagamento: string;
  observacoes: string;
};

type ReciboPreviewProps = {
  visible: boolean;
  onClose: () => void;
  dados: DadosReciboPreview;
  config: ConfiguracaoEmpresaPreview;
  numero: number;
};

export default function ReciboPreview({
  visible,
  onClose,
  dados,
  config,
  numero
}: ReciboPreviewProps) {
  
  const valorFinal = dados.valor;
  const dataAtual = new Date().toLocaleDateString('pt-BR');
  const numeroFormatado = String(numero).padStart(6, '0');

  const gerarTextoRecibo = () => {
    return `
${'='.repeat(50)}
                    ${config.nomeOficina}
${'='.repeat(50)}
CNPJ: ${config.cnpj}
${config.endereco} - ${config.cidade}
Tel: ${config.telefone} | Email: ${config.email}
Motorícia: ${config.motorEcia} | Resp: ${config.responsavel}
${'='.repeat(50)}

RECIBO Nº ${numeroFormatado}
Data: ${dataAtual}

${'-'.repeat(50)}
DADOS DO CLIENTE
${'-'.repeat(50)}
Nome: ${dados.clienteNome}
${dados.clienteTelefone ? `Telefone: ${dados.clienteTelefone}` : ''}
${dados.clienteEmail ? `E-mail: ${dados.clienteEmail}` : ''}

${'-'.repeat(50)}
DADOS DO SERVIÇO
${'-'.repeat(50)}
Equipamento: ${dados.equipamento}
Descrição: ${dados.descricao}

${'-'.repeat(50)}
VALORES
${'-'.repeat(50)}
Valor: ${formatMoneyLocal(valorFinal)}
Forma de Pagamento: ${dados.formaPagamento}

${dados.observacoes ? `\nObservações: ${dados.observacoes}\n` : ''}

${'-'.repeat(50)}

${config.cidade}, ${dataAtual}

Assinatura do Cliente: ____________________

${'='.repeat(50)}
Este documento é um comprovante de pagamento
${'='.repeat(50)}
    `;
  };

  const handleCompartilhar = async () => {
    try {
      const textoRecibo = gerarTextoRecibo();
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(textoRecibo, {
          mimeType: 'text/plain',
          dialogTitle: `Recibo ${numeroFormatado}`
        });
      } else {
        await Share.share({
          message: textoRecibo,
          title: `Recibo ${numeroFormatado}`
        });
      }
      onClose();
    } catch (error) {
      console.error('Erro ao compartilhar:', error);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalContainer}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitulo}>🧾 Prévia do Recibo</Text>
            <TouchableOpacity onPress={onClose} style={styles.botaoFechar}>
              <Text style={styles.botaoFecharTexto}>✗</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.previewScroll}>
            <View style={styles.reciboContainer}>
              <Text style={styles.previewEmpresa}>{config.nomeOficina}</Text>
              <Text style={styles.previewEmpresaInfo}>CNPJ: {config.cnpj}</Text>
              <Text style={styles.previewEmpresaInfo}>{config.endereco} - {config.cidade}</Text>
              <Text style={styles.previewEmpresaInfo}>Tel: {config.telefone}</Text>
              
              <Text style={styles.previewNumero}>RECIBO Nº {numeroFormatado}</Text>
              
              <View style={styles.previewLinha}>
                <Text style={styles.previewLabel}>Cliente:</Text>
                <Text style={styles.previewValor}>{dados.clienteNome}</Text>
              </View>
              
              <View style={styles.previewLinha}>
                <Text style={styles.previewLabel}>Equipamento:</Text>
                <Text style={styles.previewValor}>{dados.equipamento}</Text>
              </View>
              
              <View style={styles.previewLinha}>
                <Text style={styles.previewLabel}>Serviço:</Text>
                <Text style={styles.previewValor}>{dados.descricao}</Text>
              </View>
              
              <View style={styles.previewLinhaValor}>
                <Text style={styles.previewLabel}>Valor:</Text>
                <Text style={styles.previewValorDestaque}>{formatMoneyLocal(valorFinal)}</Text>
              </View>
              
              <View style={styles.previewLinha}>
                <Text style={styles.previewLabel}>Pagamento:</Text>
                <Text style={styles.previewValor}>{dados.formaPagamento}</Text>
              </View>
              
              <View style={styles.previewAssinatura}>
                <Text>{config.cidade}, {dataAtual}</Text>
                <View style={styles.previewLinhaAssinatura} />
                <Text style={styles.previewAssinaturaTexto}>Assinatura do Cliente</Text>
              </View>
            </View>
          </ScrollView>

          <View style={styles.botoesPreview}>
            <TouchableOpacity style={styles.botaoCompartilhar} onPress={handleCompartilhar}>
              <Text style={styles.botaoPreviewTexto}>📤 Compartilhar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 20,
    width: '95%',
    height: '90%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  botaoFechar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#dc3545',
    justifyContent: 'center',
    alignItems: 'center',
  },
  botaoFecharTexto: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  previewScroll: {
    flex: 1,
    padding: 20,
  },
  reciboContainer: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 20,
  },
  previewEmpresa: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 5,
  },
  previewEmpresaInfo: {
    fontSize: 10,
    textAlign: 'center',
    color: '#666',
  },
  previewNumero: {
    fontSize: 14,
    fontWeight: 'bold',
    textAlign: 'center',
    marginVertical: 15,
  },
  previewLinha: {
    marginBottom: 10,
  },
  previewLinhaValor: {
    marginVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingTop: 10,
  },
  previewLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#666',
  },
  previewValor: {
    fontSize: 14,
    color: '#333',
  },
  previewValorDestaque: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#28a745',
  },
  previewAssinatura: {
    marginTop: 30,
    alignItems: 'center',
  },
  previewLinhaAssinatura: {
    width: '80%',
    borderBottomWidth: 1,
    borderBottomColor: '#000',
    marginVertical: 10,
  },
  previewAssinaturaTexto: {
    fontSize: 10,
    color: '#666',
  },
  botoesPreview: {
    padding: 15,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  botaoCompartilhar: {
    backgroundColor: '#17a2b8',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoPreviewTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
});