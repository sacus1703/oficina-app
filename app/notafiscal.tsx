import { StyleSheet, Text, View, TouchableOpacity, StatusBar, ActivityIndicator } from 'react-native';
import { useState, useEffect, useCallback } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { WebView } from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

export default function NotaFiscalScreen() {
  const params = useLocalSearchParams<{ url?: string }>();
  const [url, setUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const carregarUrl = useCallback(async () => {
    try {
      const savedUrl = await AsyncStorage.getItem('@link_nota_fiscal');
      const urlToUse = params.url || savedUrl || 'https://www.nfe.fazenda.gov.br/portal/principal.aspx';
      setUrl(urlToUse);
    } catch (error) {
      console.error('Erro ao carregar URL:', error);
      setUrl('https://www.nfe.fazenda.gov.br/portal/principal.aspx');
    }
  }, [params.url]);

  useEffect(() => {
    carregarUrl();
  }, [carregarUrl]);

  const handleLoadStart = () => {
    setLoading(true);
    setError(null);
  };

  const handleLoadEnd = () => {
    setLoading(false);
  };

  const handleError = (syntheticEvent: any) => {
    const { nativeEvent } = syntheticEvent;
    console.error('Erro ao carregar página:', nativeEvent);
    setError('Não foi possível carregar a página. Verifique sua conexão com a internet.');
    setLoading(false);
  };

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
      <View style={styles.container}>
        
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.botaoVoltar}>
            <Ionicons name="arrow-back" size={24} color="#fd7e14" />
          </TouchableOpacity>
          <Text style={styles.titulo}>Nota Fiscal Eletrônica</Text>
          <View style={styles.placeholder} />
        </View>

        {url ? (
          <WebView
            source={{ uri: url }}
            style={styles.webview}
            onLoadStart={handleLoadStart}
            onLoadEnd={handleLoadEnd}
            onError={handleError}
            startInLoadingState={true}
            renderLoading={() => (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#fd7e14" />
                <Text style={styles.loadingText}>Carregando...</Text>
              </View>
            )}
          />
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📃</Text>
            <Text style={styles.emptyText}>Nenhuma URL configurada</Text>
            <Text style={styles.emptySubtext}>
              Acesse Configurações e defina o link do portal de Nota Fiscal
            </Text>
            <TouchableOpacity 
              style={styles.botaoConfigurar}
              onPress={() => router.push('/configuracoes')}
            >
              <Text style={styles.botaoConfigurarTexto}>⚙️ Ir para Configurações</Text>
            </TouchableOpacity>
          </View>
        )}

        {loading && url && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#fd7e14" />
            <Text style={styles.loadingOverlayText}>Carregando página...</Text>
          </View>
        )}

        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorIcon}>⚠️</Text>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity 
              style={styles.botaoTentar}
              onPress={() => {
                setError(null);
                setLoading(true);
                setUrl(url + '?reload=' + Date.now());
              }}
            >
              <Text style={styles.botaoTentarTexto}>🔄 Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        )}

      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    elevation: 2,
  },
  botaoVoltar: {
    padding: 8,
  },
  titulo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  placeholder: {
    width: 40,
  },
  webview: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: '#666',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingOverlayText: {
    marginTop: 10,
    fontSize: 14,
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
  },
  botaoConfigurar: {
    backgroundColor: '#fd7e14',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  botaoConfigurarTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
  errorContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: 20,
  },
  errorText: {
    fontSize: 16,
    color: '#dc3545',
    textAlign: 'center',
    marginBottom: 20,
  },
  botaoTentar: {
    backgroundColor: '#007BFF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  botaoTentarTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
});