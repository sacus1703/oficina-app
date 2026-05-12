import { StyleSheet, Text, TouchableOpacity, ScrollView, StatusBar, View, Alert } from 'react-native';
import { router } from 'expo-router';
import { useState, useEffect } from 'react';
import { getEstatisticasGerais, getFaturamentoMensal } from '../services/database';
import { formatMoney, formatMoneyShort, formatNumber } from '../utils/formatters';
import { getMesAtual, getMesAnoAtual } from '../utils/dateUtils';

export default function HomeScreen() {
  const [estatisticas, setEstatisticas] = useState({
    totalClientes: 0,
    totalServicos: 0,
    servicosPendentes: 0,
    faturamentoTotal: 0
  });
  
  const [faturamentoMensal, setFaturamentoMensal] = useState({
    totalFaturado: 0,
    totalServicos: 0,
    ticketMedio: 0
  });
  
  const [mesAtual, setMesAtual] = useState('');

  // Carregar estatísticas ao abrir a tela
  useEffect(() => {
    async function carregarDados() {
      await carregarEstatisticas();
      await carregarFaturamentoMensal();
    }
    
    carregarDados();
  }, []);

  async function carregarEstatisticas() {
    const dados = await getEstatisticasGerais();
    if (dados) {
      setEstatisticas(dados);
    }
  }

  async function carregarFaturamentoMensal() {
    const { mes, ano } = getMesAnoAtual();
    setMesAtual(getMesAtual());
    const dados = await getFaturamentoMensal(mes, ano);
    setFaturamentoMensal(dados);
  }

  // Função para mostrar detalhes do faturamento mensal
  function handleFaturamentoClick() {
    Alert.alert(
      `📊 Faturamento - ${mesAtual}`,
      `Total Faturado: ${formatMoney(faturamentoMensal.totalFaturado)}\n` +
      `Serviços Concluídos: ${formatNumber(faturamentoMensal.totalServicos)}\n` +
      `Ticket Médio: ${formatMoney(faturamentoMensal.ticketMedio)}\n\n` +
      `💰 Faturamento Total Histórico: ${formatMoney(estatisticas.faturamentoTotal)}`,
      [{ text: 'OK' }]
    );
  }

  // Função para Nota Fiscal
  function handleNotaFiscal() {
    Alert.alert(
      'Nota Fiscal',
      'Deseja abrir o portal da NF-e?\n\nVocê será redirecionado para o site oficial.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Abrir Portal', 
          onPress: () => {
            Alert.alert('Redirecionar', 'Em produção, abriria o site: https://www.nfse.gov.br/EmissorNacional');
          }
        }
      ]
    );
  }

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        
        {/* Cabeçalho */}
        <View style={styles.header}>
          <Text style={styles.titulo}>Oficina MotorEcia</Text>
          <Text style={styles.subtitulo}>
          
          </Text>
        </View>

        {/* Cards de estatísticas */}
        <View style={styles.statsContainer}>
          <TouchableOpacity style={[styles.statCard, { backgroundColor: '#007BFF' }]} onPress={() => router.push('/clientes')}>
            <Text style={styles.statNumero}>{formatNumber(estatisticas.totalClientes)}</Text>
            <Text style={styles.statLabel}>Clientes</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={[styles.statCard, { backgroundColor: '#28a745' }]} onPress={() => router.push('/servicos')}>
            <Text style={styles.statNumero}>{formatNumber(estatisticas.totalServicos)}</Text>
            <Text style={styles.statLabel}>Serviços</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={[styles.statCard, { backgroundColor: '#ffc107' }]} onPress={() => router.push('/servicos')}>
            <Text style={styles.statNumero}>{formatNumber(estatisticas.servicosPendentes)}</Text>
            <Text style={styles.statLabel}>Pendentes</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={[styles.statCard, { backgroundColor: '#17a2b8' }]} onPress={handleFaturamentoClick}>
            <Text style={styles.statNumero}>{formatMoneyShort(faturamentoMensal.totalFaturado)}</Text>
            <Text style={styles.statLabel}>Faturamento</Text>
            <Text style={styles.statMes}>{mesAtual.split(' ')[0]}</Text>
          </TouchableOpacity>
        </View>

        {/* Menu Principal */}
        <Text style={styles.menuTitulo}>Menu Principal</Text>
        
        <View style={styles.menuGrid}>
          {/* Clientes */}
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={() => router.push('/clientes')}
          >
            <View style={[styles.menuIcone, { backgroundColor: '#007BFF' }]}>
              <Text style={styles.menuIconeTexto}>👥</Text>
            </View>
            <Text style={styles.menuTexto}>Clientes</Text>
            <Text style={styles.menuDescricao}>Cadastrar e gerenciar</Text>
          </TouchableOpacity>

          {/* Consultar Clientes */}
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={() => router.push('/consultar')}
          >
            <View style={[styles.menuIcone, { backgroundColor: '#17a2b8' }]}>
              <Text style={styles.menuIconeTexto}>🔍</Text>
            </View>
            <Text style={styles.menuTexto}>Consultar</Text>
            <Text style={styles.menuDescricao}>Ver pendências</Text>
          </TouchableOpacity>

          {/* Serviços */}
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={() => router.push('/servicos')}
          >
            <View style={[styles.menuIcone, { backgroundColor: '#28a745' }]}>
              <Text style={styles.menuIconeTexto}>🔧</Text>
            </View>
            <Text style={styles.menuTexto}>Serviços</Text>
            <Text style={styles.menuDescricao}>Gerenciar serviços</Text>
          </TouchableOpacity>

          {/* Despesas */}
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={() => router.push('/despesas')}
          >
            <View style={[styles.menuIcone, { backgroundColor: '#dc3545' }]}>
              <Text style={styles.menuIconeTexto}>💰</Text>
            </View>
            <Text style={styles.menuTexto}>Despesas</Text>
            <Text style={styles.menuDescricao}>Controlar gastos</Text>
          </TouchableOpacity>

          {/* Orçamento */}
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={() => router.push('/orcamento')}
          >
            <View style={[styles.menuIcone, { backgroundColor: '#fd7e14' }]}>
              <Text style={styles.menuIconeTexto}>📄</Text>
            </View>
            <Text style={styles.menuTexto}>Orçamento</Text>
            <Text style={styles.menuDescricao}>Gerar orçamento</Text>
          </TouchableOpacity>

          {/* Recibo */}
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={() => router.push('/recibo')}
          >
            <View style={[styles.menuIcone, { backgroundColor: '#20c997' }]}>
              <Text style={styles.menuIconeTexto}>🧾</Text>
            </View>
            <Text style={styles.menuTexto}>Recibo</Text>
            <Text style={styles.menuDescricao}>Emitir comprovante</Text>
          </TouchableOpacity>

          {/* Configurações */}
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={() => router.push('/configuracoes')}
          >
            <View style={[styles.menuIcone, { backgroundColor: '#6c757d' }]}>
              <Text style={styles.menuIconeTexto}>⚙️</Text>
            </View>
            <Text style={styles.menuTexto}>Configurações</Text>
            <Text style={styles.menuDescricao}>Ajustes do app</Text>
          </TouchableOpacity>

          {/* Nota Fiscal */}
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={handleNotaFiscal}
          >
            <View style={[styles.menuIcone, { backgroundColor: '#6c757d' }]}>
              <Text style={styles.menuIconeTexto}>📃</Text>
            </View>
            <Text style={styles.menuTexto}>Nota Fiscal</Text>
            <Text style={styles.menuDescricao}>Emitir NF-e</Text>
          </TouchableOpacity>
        </View>

        {/* Versão do App */}
        <Text style={styles.versao}>Versão 1.0.0</Text>
        
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#fff',
    paddingTop: 60,
    paddingBottom: 30,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  titulo: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#333',
  },
  subtitulo: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 8,
    color: '#666',
  },
  statsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    padding: 15,
    gap: 10,
  },
  statCard: {
    flex: 1,
    minWidth: '22%',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  statNumero: {
    fontSize: 16,
    fontWeight: 'bold',
    color: 'white',
  },
  statLabel: {
    fontSize: 10,
    color: 'white',
    marginTop: 4,
  },
  statMes: {
    fontSize: 9,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },
  menuTitulo: {
    fontSize: 20,
    fontWeight: 'bold',
    marginLeft: 20,
    marginTop: 20,
    marginBottom: 15,
    color: '#333',
  },
  menuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    gap: 12,
  },
  menuItem: {
    width: '48%',
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  menuIcone: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  menuIconeTexto: {
    fontSize: 30,
  },
  menuTexto: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  menuDescricao: {
    fontSize: 11,
    color: '#999',
    textAlign: 'center',
  },
  versao: {
    textAlign: 'center',
    color: '#bbb',
    fontSize: 12,
    marginBottom: 30,
    marginTop: 20,
  },
});