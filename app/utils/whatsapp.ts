import { Linking, Alert } from 'react-native';

/**
 * Abre o WhatsApp com o número do cliente
 * @param phoneNumber - Número do telefone (apenas números, com DDD)
 * @param message - Mensagem opcional para pré-preencher
 */
export const openWhatsApp = async (phoneNumber: string, message?: string) => {
  if (!phoneNumber || phoneNumber.length < 10) {
    Alert.alert('Atenção', 'Número de telefone inválido ou incompleto');
    return;
  }

  // Limpar número (remover tudo que não é dígito)
  const cleanNumber = phoneNumber.replace(/\D/g, '');
  
  // Formatar para o padrão internacional (Brasil: 55 + DDD + número)
  let internationalNumber = cleanNumber;
  if (!cleanNumber.startsWith('55')) {
    internationalNumber = `55${cleanNumber}`;
  }
  
  // Codificar a mensagem para URL
  const encodedMessage = message ? encodeURIComponent(message) : '';
  
  // URL do WhatsApp (funciona em qualquer plataforma)
  const url = `https://wa.me/${internationalNumber}?text=${encodedMessage}`;
  
  try {
    const supported = await Linking.canOpenURL(url);
    if (supported) {
      await Linking.openURL(url);
    } else {
      // Tentar o esquema direto do WhatsApp
      const whatsappUrl = `whatsapp://send?phone=${internationalNumber}&text=${encodedMessage}`;
      const whatsappSupported = await Linking.canOpenURL(whatsappUrl);
      
      if (whatsappSupported) {
        await Linking.openURL(whatsappUrl);
      } else {
        Alert.alert(
          'WhatsApp não encontrado',
          'Parece que o WhatsApp não está instalado neste dispositivo.',
          [{ text: 'OK' }]
        );
      }
    }
  } catch (error) {
    console.error('Erro ao abrir WhatsApp:', error);
    Alert.alert('Erro', 'Não foi possível abrir o WhatsApp. Tente novamente.');
  }
};