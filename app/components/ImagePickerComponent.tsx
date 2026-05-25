import { StyleSheet, Text, View, TouchableOpacity, Modal, Alert, Image } from 'react-native';
import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';

type ImagePickerProps = {
  visible: boolean;
  onClose: () => void;
  onSave: (imageBase64: string) => void;
  currentImage?: string;
  title: string;
  subtitle: string;
};

export default function ImagePickerComponent({ 
  visible, 
  onClose, 
  onSave, 
  currentImage, 
  title, 
  subtitle 
}: ImagePickerProps) {
  const [preview, setPreview] = useState<string | null>(currentImage || null);

  const pedirPermissaoGaleria = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permissão necessária', 'Precisamos de acesso à sua galeria');
      return false;
    }
    return true;
  };

  const importarImagem = async () => {
    const temPermissao = await pedirPermissaoGaleria();
    if (!temPermissao) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 0.8,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      const base64String = `data:image/png;base64,${result.assets[0].base64}`;
      setPreview(base64String);
    }
  };

  const salvar = () => {
    if (preview) {
      onSave(preview);
      onClose();
    } else {
      Alert.alert('Atenção', 'Nenhuma imagem selecionada');
    }
  };

  const remover = () => {
    setPreview(null);
    onSave('');
    Alert.alert('Sucesso', 'Imagem removida');
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <View style={styles.container}>
        <Text style={styles.titulo}>{title}</Text>
        <Text style={styles.subtitulo}>{subtitle}</Text>

        {/* DICA DO TAMANHO IDEAL */}
        <View style={styles.dicaContainer}>
          <Text style={styles.dicaTexto}>📌 Recomendações para melhor resultado:</Text>
          <Text style={styles.dicaItem}>• Fundo branco ou transparente</Text>
          <Text style={styles.dicaItem}>• Imagem com boa resolução</Text>
          <Text style={styles.dicaItem}>• Formato PNG (melhor qualidade)</Text>
          <Text style={styles.dicaItem}>• Para assinatura: formato largo (ex: 800x200px)</Text>
          <Text style={styles.dicaItem}>• Para logo: formato quadrado (ex: 500x500px)</Text>
        </View>

        {preview ? (
          <View style={styles.previewContainer}>
            <Text style={styles.previewLabel}>Imagem atual:</Text>
            <Image source={{ uri: preview }} style={styles.previewImage} resizeMode="contain" />
            <TouchableOpacity style={styles.botaoRemover} onPress={remover}>
              <Text style={styles.botaoRemoverTexto}>🗑️ Remover</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.placeholderContainer}>
            <Text style={styles.placeholderText}>🖼️</Text>
            <Text style={styles.placeholderMessage}>Nenhuma imagem selecionada</Text>
          </View>
        )}

        <View style={styles.botoesContainer}>
          <TouchableOpacity style={styles.botaoGaleria} onPress={importarImagem}>
            <Text style={styles.botaoTexto}>📷 Escolher da Galeria</Text>
          </TouchableOpacity>
        </View>

        {currentImage && !preview && (
          <TouchableOpacity style={styles.botaoUsarAtual} onPress={() => setPreview(currentImage)}>
            <Text style={styles.botaoUsarAtualTexto}>↻ Usar imagem salva anteriormente</Text>
          </TouchableOpacity>
        )}

        <View style={styles.botoesFooter}>
          <TouchableOpacity style={styles.botaoCancelar} onPress={onClose}>
            <Text style={styles.botaoCancelarTexto}>Cancelar</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.botaoSalvar} onPress={salvar}>
            <Text style={styles.botaoSalvarTexto}>Salvar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 20,
    paddingTop: 50,
  },
  titulo: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#333',
    marginBottom: 10,
  },
  subtitulo: {
    fontSize: 14,
    textAlign: 'center',
    color: '#666',
    marginBottom: 20,
  },
  dicaContainer: {
    backgroundColor: '#e8f4fd',
    padding: 15,
    borderRadius: 10,
    marginBottom: 20,
  },
  dicaTexto: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#007BFF',
    marginBottom: 8,
  },
  dicaItem: {
    fontSize: 12,
    color: '#555',
    marginBottom: 4,
  },
  previewContainer: {
    alignItems: 'center',
    marginVertical: 20,
  },
  previewLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5,
  },
  previewImage: {
    width: '80%',
    height: 150,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    backgroundColor: '#fff',
  },
  placeholderContainer: {
    alignItems: 'center',
    marginVertical: 30,
  },
  placeholderText: {
    fontSize: 80,
    marginBottom: 10,
  },
  placeholderMessage: {
    fontSize: 16,
    color: '#999',
  },
  botoesContainer: {
    marginBottom: 15,
  },
  botaoGaleria: {
    backgroundColor: '#17a2b8',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoTexto: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  botaoUsarAtual: {
    backgroundColor: '#e9ecef',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 15,
  },
  botaoUsarAtualTexto: {
    color: '#333',
  },
  botoesFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  botaoCancelar: {
    flex: 1,
    backgroundColor: '#6c757d',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoCancelarTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
  botaoSalvar: {
    flex: 1,
    backgroundColor: '#28a745',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoSalvarTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
  botaoRemover: {
    marginTop: 10,
    backgroundColor: '#dc3545',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 8,
  },
  botaoRemoverTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
});