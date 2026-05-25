import { StyleSheet, Text, View, TouchableOpacity, ScrollView, StatusBar, ActivityIndicator, Modal } from 'react-native';
import { useState, useEffect, useCallback } from 'react';
import { formatMoney, formatMoneyShort, formatNumber } from '../utils/formatters';
import { getFaturamentoMensal, getFaturamentoUltimos6Meses, getDespesasPorMes, getDespesasUltimos6Meses } from '../services/database';

type FaturamentoData = {
  totalFaturado: number;
  totalServicos: number;
  ticketMedio: number;
};

type DespesasData = {
  totalDespesas: number;
  quantidade: number;
};

type HistoricoItem = {
  mes: number;
  ano: number;
  totalFaturado: number;
  totalServicos: number;
  totalDespesas: number;
  lucro: number;
};

export default function FaturamentoScreen() {
  const [loading, setLoading] = useState(true);
  const [faturamento, setFaturamento] = useState<FaturamentoData>({
    totalFaturado: 0,
    totalServicos: 0,
    ticketMedio: 0
  });
  const [despesas, setDespesas] = useState<DespesasData>({
    totalDespesas: 0,
    quantidade: 0
  });
  const [lucro, setLucro] = useState(0);
  const [mesSelecionado, setMesSelecionado] = useState<number>(new Date().getMonth() + 1);
  const [anoSelecionado, setAnoSelecionado] = useState<number>(new Date().getFullYear());
  const [historico, setHistorico] = useState<HistoricoItem[]>([]);
  const [modalMesVisivel, setModalMesVisivel] = useState(false);
  const [modalAnoVisivel, setModalAnoVisivel] = useState(false);

  const meses = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const anos = [2023, 2024, 2025, 2026, 2027, 2028];

  const carregarFaturamento = useCallback(async () => {
    const dados = await getFaturamentoMensal(mesSelecionado, anoSelecionado);
    setFaturamento(dados);
  }, [mesSelecionado, anoSelecionado]);

  const carregarDespesas = useCallback(async () => {
    const dados = await getDespesasPorMes(mesSelecionado, anoSelecionado);
    setDespesas(dados);
  }, [mesSelecionado, anoSelecionado]);

  const carregarHistorico = useCallback(async () => {
    const faturamentoHistorico = await getFaturamentoUltimos6Meses();
    const despesasHistorico = await getDespesasUltimos6Meses();
    
    const historicoCompleto: HistoricoItem[] = faturamentoHistorico.map((item: any, index: number) => {
      const despesasDoMes = despesasHistorico.find((d: any) => d.mes === item.mes && d.ano === item.ano) || { totalDespesas: 0, quantidade: 0  };
      return {
        mes: item.mes,
        ano: item.ano,
        totalFaturado: item.totalFaturado,
        totalServicos: item.totalServicos,
        totalDespesas: despesasDoMes.totalDespesas,
        lucro: item.totalFaturado - despesasDoMes.totalDespesas
      };
    });
    
    setHistorico(historicoCompleto);
  }, []);

  const carregarDados = useCallback(async () => {
    setLoading(true);
    await carregarFaturamento();
    await carregarDespesas();
    await carregarHistorico();
    setLoading(false);
  }, [carregarFaturamento, carregarDespesas, carregarHistorico]);

  // Carregar dados quando mudar mês/ano
  useEffect(() => {
    carregarDados();
  }, [mesSelecionado, anoSelecionado, carregarDados]);

  // Calcular lucro quando faturamento ou despesas mudarem
  useEffect(() => {
    setLucro(faturamento.totalFaturado - despesas.totalDespesas);
  }, [faturamento, despesas]);

  function getNomeMes(mes: number): string {
    return meses[mes - 1];
  }

  function selecionarMes(mes: number) {
    setMesSelecionado(mes);
    setModalMesVisivel(false);
  }

  function selecionarAno(ano: number) {
    setAnoSelecionado(ano);
    setModalAnoVisivel(false);
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007BFF" />
        <Text style={styles.loadingText}>Carregando faturamento...</Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
      <ScrollView style={styles.container}>
        
        <Text style={styles.titulo}>📊 Demonstrativo</Text>

        {/* Seletor de Mês/Ano */}
        <View style={styles.seletorContainer}>
          <TouchableOpacity style={styles.seletorBotao} onPress={() => setModalMesVisivel(true)}>
            <Text style={styles.seletorLabel}>Mês</Text>
            <Text style={styles.seletorValor}>{getNomeMes(mesSelecionado)}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.seletorBotao} onPress={() => setModalAnoVisivel(true)}>
            <Text style={styles.seletorLabel}>Ano</Text>
            <Text style={styles.seletorValor}>{anoSelecionado}</Text>
          </TouchableOpacity>
        </View>

        {/* Modais */}
        <Modal visible={modalMesVisivel} transparent={true} animationType="slide" onRequestClose={() => setModalMesVisivel(false)}>
          <View style={styles.modalContainer}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitulo}>Selecione o Mês</Text>
              <ScrollView>
                {meses.map((mes, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[styles.modalItem, mesSelecionado === index + 1 && styles.modalItemSelecionado]}
                    onPress={() => selecionarMes(index + 1)}
                  >
                    <Text style={[styles.modalItemTexto, mesSelecionado === index + 1 && styles.modalItemTextoSelecionado]}>
                      {mes}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TouchableOpacity style={styles.modalFechar} onPress={() => setModalMesVisivel(false)}>
                <Text style={styles.modalFecharTexto}>Fechar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <Modal visible={modalAnoVisivel} transparent={true} animationType="slide" onRequestClose={() => setModalAnoVisivel(false)}>
          <View style={styles.modalContainer}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitulo}>Selecione o Ano</Text>
              <ScrollView>
                {anos.map((ano) => (
                  <TouchableOpacity
                    key={ano}
                    style={[styles.modalItem, anoSelecionado === ano && styles.modalItemSelecionado]}
                    onPress={() => selecionarAno(ano)}
                  >
                    <Text style={[styles.modalItemTexto, anoSelecionado === ano && styles.modalItemTextoSelecionado]}>
                      {ano}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TouchableOpacity style={styles.modalFechar} onPress={() => setModalAnoVisivel(false)}>
                <Text style={styles.modalFecharTexto}>Fechar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* Cards de Resumo */}
        <View style={styles.resumoContainer}>
          <View style={[styles.resumoCard, { backgroundColor: '#17a2b8' }]}>
            <Text style={styles.resumoValor}>{formatMoney(faturamento.totalFaturado)}</Text>
            <Text style={styles.resumoLabel}>Faturamento</Text>
          </View>
          
          <View style={[styles.resumoCard, { backgroundColor: '#dc3545' }]}>
            <Text style={styles.resumoValor}>{formatMoney(despesas.totalDespesas)}</Text>
            <Text style={styles.resumoLabel}>Despesas</Text>
          </View>
          
          <View style={[styles.resumoCard, { backgroundColor: lucro >= 0 ? '#28a745' : '#ffc107' }]}>
            <Text style={styles.resumoValor}>{formatMoney(lucro)}</Text>
            <Text style={styles.resumoLabel}>Lucro Líquido</Text>
          </View>
        </View>

        {/* Detalhes adicionais */}
        <View style={styles.detalhesContainer}>
          <View style={styles.detalheItem}>
            <Text style={styles.detalheLabel}>Serviços Concluídos:</Text>
            <Text style={styles.detalheValor}>{formatNumber(faturamento.totalServicos)}</Text>
          </View>
          <View style={styles.detalheItem}>
            <Text style={styles.detalheLabel}>Ticket Médio:</Text>
            <Text style={styles.detalheValor}>{formatMoney(faturamento.ticketMedio)}</Text>
          </View>
          <View style={styles.detalheItem}>
            <Text style={styles.detalheLabel}>Total de Despesas:</Text>
            <Text style={styles.detalheValor}>{formatNumber(despesas.quantidade)}</Text>
          </View>
        </View>

        {/* Alerta se despesa maior que faturamento */}
        {despesas.totalDespesas > faturamento.totalFaturado && (
          <View style={styles.alertaContainer}>
            <Text style={styles.alertaTexto}>⚠️ Atenção! Suas despesas superam o faturamento do mês.</Text>
          </View>
        )}

        {/* Histórico */}
        <Text style={styles.historicoTitulo}>📈 Histórico - Últimos 6 Meses</Text>
        
        {historico.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Nenhum dado disponível</Text>
          </View>
        ) : (
          <View style={styles.historicoContainer}>
            <View style={styles.historicoHeader}>
              <Text style={[styles.historicoCell, styles.historicoMes]}>Mês/Ano</Text>
              <Text style={[styles.historicoCell, styles.historicoFaturamento]}>Faturamento</Text>
              <Text style={[styles.historicoCell, styles.historicoDespesas]}>Despesas</Text>
              <Text style={[styles.historicoCell, styles.historicoLucro]}>Lucro</Text>
            </View>
            
            {historico.map((item, index) => (
              <TouchableOpacity 
                key={index} 
                style={styles.historicoRow}
                onPress={() => {
                  setMesSelecionado(item.mes);
                  setAnoSelecionado(item.ano);
                }}
              >
                <Text style={[styles.historicoCell, styles.historicoMes]}>
                  {getNomeMes(item.mes)}/{item.ano}
                </Text>
                <Text style={[styles.historicoCell, styles.historicoFaturamento, { color: '#17a2b8' }]}>
                  {formatMoneyShort(item.totalFaturado)}
                </Text>
                <Text style={[styles.historicoCell, styles.historicoDespesas, { color: '#dc3545' }]}>
                  {formatMoneyShort(item.totalDespesas)}
                </Text>
                <Text style={[styles.historicoCell, styles.historicoLucro, { color: item.lucro >= 0 ? '#28a745' : '#ffc107' }]}>
                  {formatMoneyShort(item.lucro)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <Text style={styles.dicaTexto}>
          💡 Dica: Toque em um mês do histórico para ver os detalhes
        </Text>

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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  titulo: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
    color: '#333',
  },
  seletorContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 15,
    marginBottom: 20,
  },
  seletorBotao: {
    flex: 1,
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
  },
  seletorLabel: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
  },
  seletorValor: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 20,
    width: '80%',
    maxHeight: '70%',
    padding: 20,
  },
  modalTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 15,
  },
  modalItem: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    alignItems: 'center',
  },
  modalItemSelecionado: {
    backgroundColor: '#007BFF',
    borderRadius: 8,
  },
  modalItemTexto: {
    fontSize: 16,
    color: '#333',
  },
  modalItemTextoSelecionado: {
    color: 'white',
    fontWeight: 'bold',
  },
  modalFechar: {
    marginTop: 15,
    padding: 12,
    backgroundColor: '#6c757d',
    borderRadius: 8,
    alignItems: 'center',
  },
  modalFecharTexto: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  resumoContainer: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  resumoCard: {
    flex: 1,
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 2,
  },
  resumoValor: {
    fontSize: 14,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 5,
    textAlign: 'center',
  },
  resumoLabel: {
    fontSize: 10,
    color: 'white',
  },
  detalhesContainer: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
  },
  detalheItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  detalheLabel: {
    fontSize: 14,
    color: '#666',
  },
  detalheValor: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
  },
  alertaContainer: {
    backgroundColor: '#fff3cd',
    padding: 12,
    borderRadius: 8,
    marginBottom: 20,
    borderLeftWidth: 4,
    borderLeftColor: '#ffc107',
  },
  alertaTexto: {
    color: '#856404',
    fontWeight: 'bold',
    textAlign: 'center',
  },
  historicoTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  historicoContainer: {
    backgroundColor: 'white',
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 2,
  },
  historicoHeader: {
    flexDirection: 'row',
    backgroundColor: '#007BFF',
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  historicoRow: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  historicoCell: {
    fontSize: 11,
  },
  historicoMes: {
    flex: 2,
    fontWeight: 'bold',
    color: '#333',
  },
  historicoFaturamento: {
    flex: 2,
    textAlign: 'right',
    fontWeight: 'bold',
  },
  historicoDespesas: {
    flex: 2,
    textAlign: 'right',
    fontWeight: 'bold',
  },
  historicoLucro: {
    flex: 2,
    textAlign: 'right',
    fontWeight: 'bold',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    backgroundColor: 'white',
    borderRadius: 12,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
  },
  dicaTexto: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    marginTop: 20,
    marginBottom: 30,
  },
});