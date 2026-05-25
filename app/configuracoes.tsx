import { StyleSheet, Text, View, TouchableOpacity, ScrollView, StatusBar, Alert, Switch, Share, TextInput } from 'react-native';
import { router } from 'expo-router';
import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { 
  fazerBackupSimples, 
  getClientes,
  getServicosPendentes,
  getDespesas,
  getFaturamentoUltimos6Meses
} from './services/database';
import { formatMoney } from './utils/formatters';

// ============================================
// FUNÇÕES AUXILIARES
// ============================================

function escapeCSV(str: string): string {
  if (str === undefined || str === null) return '';
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes(';')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// ============================================
// TELA PRINCIPAL
// ============================================

export default function ConfiguracoesScreen() {
  const colorScheme = useColorScheme();
  const [notificacoes, setNotificacoes] = useState(true);
  const [modoEscuro, setModoEscuro] = useState(colorScheme === 'dark');
  const [backupAutomatico, setBackupAutomatico] = useState(false);
  const [linkNotaFiscal, setLinkNotaFiscal] = useState('');
  const [totalClientes, setTotalClientes] = useState(0);
  const versaoApp = '1.0.0';

  useEffect(() => {
    carregarConfiguracoes();
    carregarEstatisticas();
    carregarLinkNotaFiscal();
  }, []);

  const carregarConfiguracoes = async () => {
    try {
      const savedNotificacoes = await AsyncStorage.getItem('@notificacoes');
      const savedModoEscuro = await AsyncStorage.getItem('@modo_escuro');
      const savedBackup = await AsyncStorage.getItem('@backup_automatico');
      
      if (savedNotificacoes !== null) setNotificacoes(JSON.parse(savedNotificacoes));
      if (savedModoEscuro !== null) setModoEscuro(JSON.parse(savedModoEscuro));
      if (savedBackup !== null) setBackupAutomatico(JSON.parse(savedBackup));
    } catch {
      console.error('Erro ao carregar configurações');
    }
  };

  const carregarEstatisticas = async () => {
    try {
      const clientes = await getClientes();
      setTotalClientes(clientes.length);
    } catch {
      console.error('Erro ao carregar estatísticas');
    }
  };

  const carregarLinkNotaFiscal = async () => {
    try {
      const saved = await AsyncStorage.getItem('@link_nota_fiscal');
      setLinkNotaFiscal(saved || 'https://www.nfe.fazenda.gov.br/portal/principal.aspx');
    } catch {
      setLinkNotaFiscal('https://www.nfe.fazenda.gov.br/portal/principal.aspx');
    }
  };

  const salvarLinkNotaFiscal = async () => {
    if (!linkNotaFiscal.trim()) {
      Alert.alert('Atenção', 'Digite um link válido');
      return;
    }
    try {
      await AsyncStorage.setItem('@link_nota_fiscal', linkNotaFiscal);
      Alert.alert('Sucesso', 'Link da Nota Fiscal salvo!');
    } catch {
      Alert.alert('Erro', 'Não foi possível salvar o link');
    }
  };

  const salvarConfiguracao = async (chave: string, valor: boolean) => {
    try {
      await AsyncStorage.setItem(chave, JSON.stringify(valor));
    } catch {
      console.error('Erro ao salvar configuração');
    }
  };

  const toggleModoEscuro = async () => {
    const novoValor = !modoEscuro;
    setModoEscuro(novoValor);
    await salvarConfiguracao('@modo_escuro', novoValor);
  };

  const toggleNotificacoes = async () => {
    const novoValor = !notificacoes;
    setNotificacoes(novoValor);
    await salvarConfiguracao('@notificacoes', novoValor);
  };

  const toggleBackupAutomatico = async () => {
    const novoValor = !backupAutomatico;
    setBackupAutomatico(novoValor);
    await salvarConfiguracao('@backup_automatico', novoValor);
    Alert.alert('Backup Automático', novoValor ? 'Ativado!' : 'Desativado!');
  };

  // ============================================
  // BACKUP NO CONSOLE
  // ============================================

  const handleBackupConsole = async () => {
    await fazerBackupSimples();
    Alert.alert('Backup Realizado', 'Os dados foram exibidos no console do desenvolvedor.');
  };

  // ============================================
  // RELATÓRIO PDF
  // ============================================

  const exportarRelatorioPDF = async () => {
    try {
      const clientes = await getClientes();
      const servicos = await getServicosPendentes();
      const despesas = await getDespesas();
      const faturamento = await getFaturamentoUltimos6Meses();
      
      const dataAtual = new Date().toLocaleDateString('pt-BR');
      
      let clientesHTML = '';
      clientes.forEach((c: any) => {
        clientesHTML += `<tr><td>${c.id}</td><td>${escapeCSV(c.nome)}</td><td>${c.telefone}</td><td>${new Date(c.dataCadastro).toLocaleDateString('pt-BR')}</td></tr>`;
      });
      
      let servicosHTML = '';
      servicos.forEach((s: any) => {
        servicosHTML += `<tr><td>${s.id}</td><td>${escapeCSV(s.clienteNome)}</td><td>${escapeCSV(s.equipamento)}</td><td>${s.status}</td><td>${formatMoney(s.valorOrcamento)}</td></tr>`;
      });
      
      let despesasHTML = '';
      despesas.slice(0, 10).forEach((d: any) => {
        despesasHTML += `<tr><td>${d.id}</td><td>${escapeCSV(d.descricao)}</td><td>${escapeCSV(d.categoria)}</td><td>${formatMoney(d.valor)}</td><td>${new Date(d.dataDespesa).toLocaleDateString('pt-BR')}</td></td>`;
      });
      
      let faturamentoHTML = '';
      faturamento.forEach((f: any) => {
        const nomeMes = new Date(f.ano, f.mes - 1).toLocaleDateString('pt-BR', { month: 'long' });
        faturamentoHTML += `<tr><td>${nomeMes}/${f.ano}</td><td>${formatMoney(f.totalFaturado)}</td><td>${f.totalServicos}</td></tr>`;
      });
      
      const html = `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"><title>Relatório da Oficina</title>
        <style>
          body { font-family: Arial; padding: 40px; }
          h1 { text-align: center; color: #333; }
          h2 { color: #555; margin-top: 30px; background: #f0f0f0; padding: 8px; }
          table { width: 100%; border-collapse: collapse; margin: 15px 0; }
          th { background: #007BFF; color: white; padding: 10px; text-align: left; }
          td { padding: 8px; border-bottom: 1px solid #ddd; }
          .footer { text-align: center; margin-top: 50px; font-size: 10px; color: #999; }
        </style>
        </head>
        <body>
          <h1>📊 RELATÓRIO DA OFICINA</h1>
          <p>Data: ${dataAtual} | Clientes: ${clientes.length}</p>
          
          <h2>👥 CLIENTES</h2><table><thead><tr><th>ID</th><th>Nome</th><th>Telefone</th><th>Cadastro</th></tr></thead><tbody>${clientesHTML || '<tr><td colspan="4">Nenhum cliente</td></tr>'}</tbody></table>
          
          <h2>🔧 SERVIÇOS PENDENTES</h2><tr><thead><tr><th>ID</th><th>Cliente</th><th>Equipamento</th><th>Status</th><th>Valor</th></tr></thead><tbody>${servicosHTML || '<td><td colspan="5">Nenhum serviço</td></tr>'}</tbody></table>
          
          <h2>💰 FATURAMENTO</h2><table><thead><tr><th>Mês</th><th>Total</th><th>Serviços</th></tr></thead><tbody>${faturamentoHTML || '<tr><td colspan="3">Nenhum dado</td></tr>'}</tbody></table>
          
          <h2>📋 DESPESAS</h2><tr><thead><tr><th>ID</th><th>Descrição</th><th>Categoria</th><th>Valor</th><th>Data</th></tr></thead><tbody>${despesasHTML || '<tr><td colspan="5">Nenhuma despesa</td></tr>'}</tbody></table>
          
          <div class="footer"><p>Relatório gerado pelo Sistema Oficina App</p></div>
        </body>
        </html>
      `;
      
      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Salvar Relatório PDF' });
      Alert.alert('Sucesso', 'PDF gerado com sucesso!');
    } catch (error) {
      console.error('Erro ao gerar PDF:', error);
      Alert.alert('Erro', 'Não foi possível gerar o PDF');
    }
  };

  // ============================================
  // COMPARTILHAR STATUS
  // ============================================

  const handleCompartilharStatus = async () => {
    try {
      await Share.share({
        message: `📱 Oficina App - Status\n\nClientes: ${totalClientes}\nVersão: ${versaoApp}`,
        title: 'Status do App'
      });
    } catch {
      console.error('Erro ao compartilhar');
    }
  };

  // ============================================
  // SOBRE
  // ============================================

  const handleSobre = () => {
    Alert.alert('Sobre o App', `📱 Oficina App\n\nVersão: ${versaoApp}\n\nDesenvolvido para gestão de oficinas mecânicas.\n\nFuncionalidades:\n• Clientes\n• Serviços\n• Despesas\n• Recibos\n• Orçamentos\n• Relatórios PDF\n• Nota Fiscal`);
  };

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
      <ScrollView style={styles.container}>
        
        <TouchableOpacity onPress={() => router.back()} style={styles.botaoVoltar}>
          <Text style={styles.botaoVoltarTexto}>← Voltar</Text>
        </TouchableOpacity>

        <Text style={styles.titulo}>⚙️ Configurações</Text>

        {/* Relatórios */}
        <View style={styles.card}>
          <Text style={styles.cardTitulo}>📊 Relatórios</Text>
          
          <TouchableOpacity style={styles.menuItem} onPress={exportarRelatorioPDF}>
            <View style={[styles.menuItemIcone, { backgroundColor: '#dc3545' }]}>
              <Text style={styles.menuItemIconeTexto}>📄</Text>
            </View>
            <View style={styles.menuItemContent}>
              <Text style={styles.menuItemTitulo}>Relatório PDF</Text>
              <Text style={styles.menuItemDescricao}>Exportar dados para PDF</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={handleBackupConsole}>
            <View style={[styles.menuItemIcone, { backgroundColor: '#6c757d' }]}>
              <Text style={styles.menuItemIconeTexto}>💾</Text>
            </View>
            <View style={styles.menuItemContent}>
              <Text style={styles.menuItemTitulo}>Backup no Console</Text>
              <Text style={styles.menuItemDescricao}>Exibir dados no console</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Nota Fiscal */}
        <View style={styles.card}>
          <Text style={styles.cardTitulo}>📃 Nota Fiscal</Text>
          
          <TextInput
            style={styles.inputLink}
            placeholder="https://www.nfe.fazenda.gov.br/portal/principal.aspx"
            value={linkNotaFiscal}
            onChangeText={setLinkNotaFiscal}
            autoCapitalize="none"
          />
          
          <TouchableOpacity style={styles.botaoSalvarLink} onPress={salvarLinkNotaFiscal}>
            <Text style={styles.botaoSalvarLinkTexto}>💾 Salvar Link</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.botaoTestarLink} 
            onPress={() => router.push(`/notafiscal?url=${encodeURIComponent(linkNotaFiscal)}`)}
          >
            <Text style={styles.botaoTestarLinkTexto}>🔗 Abrir Nota Fiscal</Text>
          </TouchableOpacity>
        </View>

        {/* Preferências */}
        <View style={styles.card}>
          <Text style={styles.cardTitulo}>🎨 Preferências</Text>
          
          <View style={styles.configItem}>
            <View style={styles.configItemInfo}>
              <Text style={styles.configItemTitulo}>Notificações</Text>
              <Text style={styles.configItemDescricao}>Receber alertas</Text>
            </View>
            <Switch value={notificacoes} onValueChange={toggleNotificacoes} />
          </View>

          <View style={styles.configItem}>
            <View style={styles.configItemInfo}>
              <Text style={styles.configItemTitulo}>Modo Escuro</Text>
              <Text style={styles.configItemDescricao}>Alterar tema</Text>
            </View>
            <Switch value={modoEscuro} onValueChange={toggleModoEscuro} />
          </View>

          <View style={styles.configItem}>
            <View style={styles.configItemInfo}>
              <Text style={styles.configItemTitulo}>Backup Automático</Text>
              <Text style={styles.configItemDescricao}>Salvar automaticamente</Text>
            </View>
            <Switch value={backupAutomatico} onValueChange={toggleBackupAutomatico} />
          </View>
        </View>

        {/* Informações */}
        <View style={styles.card}>
          <Text style={styles.cardTitulo}>ℹ️ Informações</Text>
          
          <View style={styles.configItem}>
            <View style={styles.configItemInfo}>
              <Text style={styles.configItemTitulo}>Clientes</Text>
              <Text style={styles.configItemDescricao}>{totalClientes} cadastrados</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.menuItem} onPress={handleCompartilharStatus}>
            <View style={[styles.menuItemIcone, { backgroundColor: '#17a2b8' }]}>
              <Text style={styles.menuItemIconeTexto}>📤</Text>
            </View>
            <View style={styles.menuItemContent}>
              <Text style={styles.menuItemTitulo}>Compartilhar Status</Text>
              <Text style={styles.menuItemDescricao}>Informações do app</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={handleSobre}>
            <View style={[styles.menuItemIcone, { backgroundColor: '#fd7e14' }]}>
              <Text style={styles.menuItemIconeTexto}>📱</Text>
            </View>
            <View style={styles.menuItemContent}>
              <Text style={styles.menuItemTitulo}>Sobre o App</Text>
              <Text style={styles.menuItemDescricao}>Versão {versaoApp}</Text>
            </View>
          </TouchableOpacity>
        </View>

        <Text style={styles.versao}>Versão {versaoApp}</Text>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  botaoVoltar: {
    marginBottom: 15,
    paddingVertical: 8,
    alignSelf: 'flex-start',
  },
  botaoVoltarTexto: {
    fontSize: 16,
    color: '#6c757d',
    fontWeight: 'bold',
  },
  titulo: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
    color: '#333',
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    elevation: 2,
  },
  cardTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingBottom: 8,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  menuItemIcone: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  menuItemIconeTexto: {
    fontSize: 20,
  },
  menuItemContent: {
    flex: 1,
  },
  menuItemTitulo: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  menuItemDescricao: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  configItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  configItemInfo: {
    flex: 1,
  },
  configItemTitulo: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  configItemDescricao: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  inputLink: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
    fontSize: 14,
    backgroundColor: '#fff',
  },
  botaoSalvarLink: {
    backgroundColor: '#28a745',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 10,
  },
  botaoSalvarLinkTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
  botaoTestarLink: {
    backgroundColor: '#fd7e14',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoTestarLinkTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
  versao: {
    textAlign: 'center',
    color: '#bbb',
    fontSize: 12,
    marginBottom: 30,
    marginTop: 10,
  },
});