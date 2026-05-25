import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View, Text } from 'react-native';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { initDatabase } from './services/database';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function setup() {
      try {
        await initDatabase();
        setIsReady(true);
      } catch (err) {
        console.error('Erro ao inicializar:', err);
        setError(err instanceof Error ? err.message : 'Erro desconhecido');
      }
    }
    setup();
  }, []);

  if (!isReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f5f5f5' }}>
        <ActivityIndicator size="large" color="#007BFF" />
        <Text style={{ marginTop: 20, fontSize: 16, color: '#333' }}>Carregando...</Text>
        <Text style={{ marginTop: 10, fontSize: 12, color: '#999' }}>Inicializando banco de dados</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f5f5f5' }}>
        <Text style={{ fontSize: 18, color: '#dc3545', marginBottom: 10 }}>Erro ao iniciar app</Text>
        <Text style={{ fontSize: 14, color: '#666', textAlign: 'center', paddingHorizontal: 20 }}>{error}</Text>
      </View>
    );
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        
        <Stack.Screen 
          name="clientes" 
          options={{ 
            title: 'Clientes', 
            headerBackTitle: 'Voltar',
            headerStyle: { backgroundColor: '#f5f5f5' },
            headerTitleStyle: { fontWeight: 'bold' },
          }} 
        />
        
        <Stack.Screen 
          name="consultar" 
          options={{ 
            title: 'Consultar Clientes', 
            headerBackTitle: 'Voltar',
            headerStyle: { backgroundColor: '#f5f5f5' },
            headerTitleStyle: { fontWeight: 'bold' },
          }} 
        />
        
        <Stack.Screen 
          name="configuracoes" 
          options={{ 
            title: 'Configurações', 
            headerBackTitle: 'Voltar',
            headerStyle: { backgroundColor: '#f5f5f5' },
            headerTitleStyle: { fontWeight: 'bold' },
          }} 
        />
        
        <Stack.Screen 
          name="notafiscal" 
          options={{ 
            title: 'Nota Fiscal', 
            headerShown: false,
          }} 
        />
        
        <Stack.Screen 
          name="orcamento" 
          options={{ 
            title: 'Orçamento', 
            headerBackTitle: 'Voltar',
            headerStyle: { backgroundColor: '#f5f5f5' },
            headerTitleStyle: { fontWeight: 'bold' },
          }} 
        />
        
        <Stack.Screen 
          name="recibo" 
          options={{ 
            title: 'Recibo', 
            headerBackTitle: 'Voltar',
            headerStyle: { backgroundColor: '#f5f5f5' },
            headerTitleStyle: { fontWeight: 'bold' },
          }} 
        />
        
        <Stack.Screen 
          name="modal" 
          options={{ 
            presentation: 'modal', 
            title: 'Modal',
            headerStyle: { backgroundColor: '#f5f5f5' },
          }} 
        />
      </Stack>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}