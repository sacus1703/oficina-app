import { StyleSheet, Text, View, TouchableOpacity, ScrollView, StatusBar, Alert, Switch, Share } from 'react-native';
import { router } from 'expo-router';
import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { exportarDadosCompletos, fazerBackupSimples } from './services/database'; // ← caminho corrigido

export default function ConfiguracoesScreen() {
  const [notificacoes, setNotificacoes] = useState(true);
  const [modoEscuro, setModoEscuro] = useState(false);
  const [backupAutomatico, setBackupAutomatico] = useState(false);
  const versaoApp = '1.0.0';

  useEffect(() => {
    carregarConfiguracoes();
  }, []);

  async function carregarConfiguracoes() {
    try {
      const savedNotificacoes = await AsyncStorage.getItem('@notificacoes');
      const savedModoEscuro = await AsyncStorage.getItem('@modo_escuro');
      const savedBackup = await AsyncStorage.getItem('@backup_automatico');
      
      if (savedNotificacoes !== null) setNotificacoes(JSON.parse(savedNotificacoes));
      if (savedModoEscuro !== null) setModoEscuro(JSON.parse(savedModoEscuro));
      if (savedBackup !== null) setBackupAutomatico(JSON.parse(savedBackup));
    } catch (error) {
      console.error('Erro ao carregar configurações:', error);
    }
  }

  async function salvarConfiguracao(chave: string, valor: boolean) {
    try {
      await AsyncStorage.setItem(chave, JSON.stringify(valor));
    } catch (error) {
      console.error('Erro ao salvar configuração:', error);
    }
  }

  function toggleNotificacoes() {
    const novoValor = !notificacoes;
    setNotificacoes(novoValor);
    salvarConfiguracao('@notificacoes', novoValor);
  }

  function toggleModoEscuro() {
    const novoValor = !modoEscuro;
    setModoEscuro(novoValor);
    salvarConfiguracao('@modo_escuro', novoValor);
    Alert.alert('Modo Escuro', 'Reinicie o app para aplicar as alterações');
  }

  function toggleBackupAutomatico() {
    const novoValor = !backupAutomatico;
    setBackupAutomatico(novoValor);
    salvarConfiguracao('@backup_automatico', novoValor);
  }

  async function handleGerarRelatorio() {
    await exportarDadosCompletos();
    Alert.alert(
      'Relatório Gerado',
      'Os dados foram exibidos no console do desenvolvedor.\n\nConecte o celular ao computador e abra o terminal para visualizar.'
    );
  }

  async function handleBackupSimples() {
    await fazerBackupSimples();
    Alert.alert(
      'Backup Realizado',
      'Os dados foram exibidos no console do desenvolvedor.\n\nConecte o celular ao computador e abra o terminal para visualizar.'
    );
  }

  async function handleCompartilharLog() {
    try {
      await Share.share({
        message: `App Oficina - Versão ${versaoApp}\nData: ${new Date().toLocaleDateString('pt-BR')}\n\nRelatório gerado com sucesso!`,
        title: 'Relatório do App'
      });
    } catch (error) {
      console.error('Erro ao compartilhar:', error);
    }
  }

  function handleLimparCache() {
    Alert.alert(
      'Limpar Cache',
      'Deseja limpar o cache do aplicativo? Isso não afetará seus dados.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Limpar', 
          onPress: async () => {
            try {
              await AsyncStorage.removeItem('@cache_temp');
              Alert.alert('Sucesso', 'Cache limpo com sucesso!');
            } catch {
              Alert.alert('Erro', 'Não foi possível limpar o cache');
            }
          }
        }
      ]
    );
  }

  function handleSobre() {
    Alert.alert(
      'Sobre o App',
      `📱 Oficina App\n\nVersão: ${versaoApp}\n\nDesenvolvido para gestão de oficinas mecânicas.\n\nFuncionalidades:\n• Gerenciamento de clientes\n• Controle de serviços\n• Emissão de recibos\n• Orçamentos\n• Controle de despesas\n• Relatórios completos`,
      [{ text: 'OK' }]
    );
  }

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        
        <TouchableOpacity onPress={() => router.back()} style={styles.botaoVoltar}>
          <Text style={styles.botaoVoltarTexto}>← Voltar</Text>
        </TouchableOpacity>

        <Text style={styles.titulo}>⚙️ Configurações</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitulo}>📊 Relatórios</Text>
          
          <TouchableOpacity style={styles.menuItem} onPress={handleGerarRelatorio}>
            <View style={styles.menuItemIcone}>
              <Text style={styles.menuItemIconeTexto}>📈</Text>
            </View>
            <View style={styles.menuItemContent}>
              <Text style={styles.menuItemTitulo}>Gerar Relatório Completo</Text>
              <Text style={styles.menuItemDescricao}>Exportar todos os dados no console</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={handleBackupSimples}>
            <View style={styles.menuItemIcone}>
              <Text style={styles.menuItemIconeTexto}>💾</Text>
            </View>
            <View style={styles.menuItemContent}>
              <Text style={styles.menuItemTitulo}>Backup Simples</Text>
              <Text style={styles.menuItemDescricao}>Gerar backup no console</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={handleCompartilharLog}>
            <View style={styles.menuItemIcone}>
              <Text style={styles.menuItemIconeTexto}>📤</Text>
            </View>
            <View style={styles.menuItemContent}>
              <Text style={styles.menuItemTitulo}>Compartilhar Relatório</Text>
              <Text style={styles.menuItemDescricao}>Enviar relatório por mensagem</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitulo}>🎨 Preferências</Text>
          
          <View style={styles.configItem}>
            <View style={styles.configItemInfo}>
              <Text style={styles.configItemTitulo}>Notificações</Text>
              <Text style={styles.configItemDescricao}>Receber alertas do sistema</Text>
            </View>
            <Switch
              value={notificacoes}
              onValueChange={toggleNotificacoes}
              trackColor={{ false: '#ddd', true: '#fd7e14' }}
              thumbColor={notificacoes ? '#fff' : '#f4f3f4'}
            />
          </View>

          <View style={styles.configItem}>
            <View style={styles.configItemInfo}>
              <Text style={styles.configItemTitulo}>Modo Escuro</Text>
              <Text style={styles.configItemDescricao}>Alterar tema do aplicativo</Text>
            </View>
            <Switch
              value={modoEscuro}
              onValueChange={toggleModoEscuro}
              trackColor={{ false: '#ddd', true: '#fd7e14' }}
              thumbColor={modoEscuro ? '#fff' : '#f4f3f4'}
            />
          </View>

          <View style={styles.configItem}>
            <View style={styles.configItemInfo}>
              <Text style={styles.configItemTitulo}>Backup Automático</Text>
              <Text style={styles.configItemDescricao}>Salvar dados automaticamente</Text>
            </View>
            <Switch
              value={backupAutomatico}
              onValueChange={toggleBackupAutomatico}
              trackColor={{ false: '#ddd', true: '#fd7e14' }}
              thumbColor={backupAutomatico ? '#fff' : '#f4f3f4'}
            />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitulo}>📦 Dados</Text>
          
          <TouchableOpacity style={styles.menuItem} onPress={handleLimparCache}>
            <View style={styles.menuItemIcone}>
              <Text style={styles.menuItemIconeTexto}>🗑️</Text>
            </View>
            <View style={styles.menuItemContent}>
              <Text style={styles.menuItemTitulo}>Limpar Cache</Text>
              <Text style={styles.menuItemDescricao}>Remover dados temporários</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitulo}>ℹ️ Informações</Text>
          
          <TouchableOpacity style={styles.menuItem} onPress={handleSobre}>
            <View style={styles.menuItemIcone}>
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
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
    backgroundColor: '#e9ecef',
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
  versao: {
    textAlign: 'center',
    color: '#bbb',
    fontSize: 12,
    marginBottom: 30,
    marginTop: 10,
  },
});