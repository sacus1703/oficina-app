import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { initDatabase } from './services/database';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  useEffect(() => {
    // Inicializa o banco de dados quando o app abrir
    initDatabase();
  }, []);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        {/* Telas principais com tabs */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        
        {/* Telas modais/stack adicionais */}
        <Stack.Screen 
          name="clientes" 
          options={{ 
            title: 'Clientes', 
            headerBackTitle: 'Voltar',
            headerStyle: {
              backgroundColor: '#f5f5f5',
            },
            headerTitleStyle: {
              fontWeight: 'bold',
            },
          }} 
        />
        
        <Stack.Screen 
          name="consultar" 
          options={{ 
            title: 'Consultar Clientes', 
            headerBackTitle: 'Voltar',
            headerStyle: {
              backgroundColor: '#f5f5f5',
            },
            headerTitleStyle: {
              fontWeight: 'bold',
            },
          }} 
        />
        
        {/* ⚠️ REMOVIDO: Stack.Screen name="servicos" - Agora é apenas nas tabs */}
        
        <Stack.Screen 
          name="modal" 
          options={{ 
            presentation: 'modal', 
            title: 'Modal',
            headerStyle: {
              backgroundColor: '#f5f5f5',
            },
          }} 
        />
      </Stack>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}