import React, { useState } from 'react';
import {
  SafeAreaView, 
  Pressable, 
  StyleSheet, 
  Text, 
  View, 
  Image, 
  FlatList,
  TouchableOpacity,
  Modal,
  SectionList
} from 'react-native';
import { AntDesign, MaterialCommunityIcons, Feather, FontAwesome5, Ionicons, MaterialIcons, Entypo } from '@expo/vector-icons';
import dataApp from "../../data/Nameapp.js";
import { useNavigation } from "@react-navigation/native";

const Discovery = () => {
  const navigation = useNavigation();
  const [input, setInput] = useState("");
  const [showQRModal, setShowQRModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedGame, setSelectedGame] = useState(null);
  
  const handleInputChange = (text) => {
    setInput(text);
  };

  const [state, SetState] = useState(dataApp);
  
  const truncateName = (name, maxLength) => {
    if (name.length > maxLength) {
      return name.substring(0, maxLength) + '...';
    } else {
      return name;
    }
  };

  const miniGames = [
    { id: '1', name: 'Caro', icon: 'grid', color: '#FF6B6B' },
    { id: '2', name: 'Cờ vua', icon: 'chess', color: '#4ECDC4' },
    { id: '3', name: 'Xếp hình', icon: 'puzzle-piece', color: '#FFD166' },
    { id: '4', name: 'Đoán từ', icon: 'text', color: '#6A0572' },
    { id: '5', name: 'Bắn bóng', icon: 'basketball', color: '#F76E11' },
    { id: '6', name: 'Đua xe', icon: 'car-sport', color: '#118AB2' }
  ];

  const utilities = [
    { id: '1', name: 'Lịch', icon: 'calendar', color: '#FF9F1C', screen: 'Calendar' },
    { id: '2', name: 'Tin tức', icon: 'newspaper-o', color: '#2EC4B6', screen: 'News' },
    { id: '3', name: 'Thời tiết', icon: 'cloud-sun', color: '#E71D36', screen: 'Weather' },
    { id: '4', name: 'Ghi chú', icon: 'sticky-note', color: '#011627', screen: 'Notes' },
    { id: '5', name: 'Bản đồ', icon: 'map-marker', color: '#6A0572', screen: 'Map' },
    { id: '6', name: 'Nhạc', icon: 'music', color: '#7209B7', screen: 'Music' },
    { id: '7', name: 'Máy tính', icon: 'calculator', color: '#4361EE', screen: 'Calculator' },
    { id: '8', name: 'Tài liệu', icon: 'file-text-o', color: '#3D5A80', screen: 'Documents' }
  ];

  // Chuẩn bị dữ liệu cho SectionList
  const sections = [
    {
      title: 'Tiện ích',
      data: [utilities],
      renderItem: ({ item }) => (
        <FlatList
          data={item}
          renderItem={renderUtility}
          keyExtractor={(item) => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.utilitiesContainer}
        />
      ),
    },
    {
      title: 'Mini Game',
      data: [miniGames],
      renderItem: ({ item }) => (
        <FlatList
          data={item}
          renderItem={renderMiniGame}
          keyExtractor={(item) => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.miniGamesContainer}
        />
      ),
    }
  ];

  const renderUtility = ({ item }) => (
    <TouchableOpacity 
      style={styles.utilityItem}
      onPress={() => navigation.navigate(item.screen)}
    >
      <View style={[styles.utilityIcon, { backgroundColor: item.color }]}>
        <FontAwesome5 name={item.icon} size={20} color="white" />
      </View>
      <Text style={styles.utilityText}>{item.name}</Text>
    </TouchableOpacity>
  );

  const renderMiniGame = ({ item }) => (
    <TouchableOpacity 
      style={[styles.miniGameItem, { backgroundColor: item.color }]}
      onPress={() => setSelectedGame(item)}
    >
      {item.icon === 'chess' || item.icon === 'puzzle-piece' ? (
        <FontAwesome5 name={item.icon} size={24} color="white" />
      ) : (
        <Ionicons name={item.icon} size={24} color="white" />
      )}
      <Text style={styles.miniGameText}>{item.name}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.searchContainer}>
          <AntDesign name="search1" size={20} color="white" />
          <Pressable 
            style={styles.searchInput} 
            onPress={() => navigation.navigate("SearchFriend")}
          >
            <Text style={styles.textSearch}>Tìm kiếm</Text>
          </Pressable>
          <TouchableOpacity onPress={() => setShowQRModal(true)}>
            <MaterialCommunityIcons name="qrcode-scan" size={24} color="white" />
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.plusButton}
            onPress={() => setShowCreateModal(true)}
          >
            <Feather name="plus" size={24} color="white" />
          </TouchableOpacity>
        </View>
      
        <SectionList
          sections={sections}
          keyExtractor={(item, index) => index.toString()}
          renderSectionHeader={({ section: { title } }) => (
            <Text style={styles.sectionTitle}>{title}</Text>
          )}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.sectionListContent}
        />
      </SafeAreaView>

      {/* Modal quét QR */}
      <Modal
        visible={showQRModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowQRModal(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Quét mã QR</Text>
              <TouchableOpacity onPress={() => setShowQRModal(false)}>
                <AntDesign name="close" size={24} color="black" />
              </TouchableOpacity>
            </View>
            <View style={styles.qrContainer}>
              <View style={styles.qrScanner}>
                <MaterialCommunityIcons name="qrcode-scan" size={150} color="#006AF5" />
              </View>
              <Text style={styles.qrText}>Đặt mã QR vào khung hình để quét</Text>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal tạo mới */}
      <Modal
        visible={showCreateModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowCreateModal(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Tạo mới</Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <AntDesign name="close" size={24} color="black" />
              </TouchableOpacity>
            </View>
            <View style={styles.createOptions}>
              <TouchableOpacity style={styles.createOption}>
                <View style={[styles.createOptionIcon, { backgroundColor: '#FF6B6B' }]}>
                  <Ionicons name="people" size={24} color="white" />
                </View>
                <Text style={styles.createOptionText}>Tạo nhóm</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.createOption}>
                <View style={[styles.createOptionIcon, { backgroundColor: '#4ECDC4' }]}>
                  <Ionicons name="calendar" size={24} color="white" />
                </View>
                <Text style={styles.createOptionText}>Tạo sự kiện</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.createOption}>
                <View style={[styles.createOptionIcon, { backgroundColor: '#FFD166' }]}>
                  <MaterialIcons name="post-add" size={24} color="white" />
                </View>
                <Text style={styles.createOptionText}>Tạo bài viết</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.createOption}>
                <View style={[styles.createOptionIcon, { backgroundColor: '#6A0572' }]}>
                  <Entypo name="game-controller" size={24} color="white" />
                </View>
                <Text style={styles.createOptionText}>Tạo phòng game</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal game */}
      <Modal
        visible={selectedGame !== null}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setSelectedGame(null)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{selectedGame?.name}</Text>
              <TouchableOpacity onPress={() => setSelectedGame(null)}>
                <AntDesign name="close" size={24} color="black" />
              </TouchableOpacity>
            </View>
            <View style={styles.gameContainer}>
              <View style={[styles.gameIcon, { backgroundColor: selectedGame?.color }]}>
                {selectedGame?.icon === 'chess' || selectedGame?.icon === 'puzzle-piece' ? (
                  <FontAwesome5 name={selectedGame?.icon} size={50} color="white" />
                ) : (
                  <Ionicons name={selectedGame?.icon} size={50} color="white" />
                )}
              </View>
              <Text style={styles.gameDescription}>
                Chơi {selectedGame?.name} ngay bây giờ hoặc mời bạn bè tham gia!
              </Text>
              <View style={styles.gameButtons}>
                <TouchableOpacity style={styles.gameButton}>
                  <Text style={styles.gameButtonText}>Chơi ngay</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.gameButton, styles.inviteButton]}>
                  <Text style={styles.inviteButtonText}>Mời bạn bè</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  safeArea: {
    flex: 1,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#006AF5",
    padding: 9,
    height: 48,
  },
  searchInput: {   
    flex: 1,
    justifyContent: "center",
    height: 48,
    marginLeft: 10,      
  },
  textSearch: {
    color: "white",
    fontWeight: '500'
  },
  plusButton: {
    marginLeft: 15,
  },
  sectionListContent: {
    paddingHorizontal: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 20,
    marginBottom: 10,
  },
  utilitiesContainer: {
    paddingVertical: 5,
  },
  utilityItem: {
    alignItems: 'center',
    marginRight: 15,
    width: 70,
  },
  utilityIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
  },
  utilityText: {
    marginTop: 5,
    fontSize: 12,
    textAlign: 'center',
  },
  miniGamesContainer: {
    paddingVertical: 5,
  },
  miniGameItem: {
    width: 120,
    height: 80,
    borderRadius: 10,
    padding: 15,
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  miniGameText: {
    color: 'white',
    marginTop: 5,
    fontWeight: '500',
  },
  appsGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
  },
  itemContainer: {
    alignItems: 'center',
    width: '33%',
    marginBottom: 20,
  },
  image: {
    width: 80,
    height: 80,
    resizeMode: 'cover',
    borderRadius: 15,
  },
  text: {
    marginTop: 5,
    fontSize: 12,
    textAlign: 'center',
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  qrContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  qrScanner: {
    width: 200,
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#006AF5',
    borderRadius: 10,
    marginBottom: 20,
  },
  qrText: {
    textAlign: 'center',
    color: '#666',
  },
  createOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  createOption: {
    width: '48%',
    alignItems: 'center',
    marginBottom: 20,
  },
  createOptionIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  createOptionText: {
    textAlign: 'center',
  },
  gameContainer: {
    alignItems: 'center',
    padding: 20,
  },
  gameIcon: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  gameDescription: {
    textAlign: 'center',
    marginBottom: 20,
    color: '#666',
  },
  gameButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  gameButton: {
    backgroundColor: '#006AF5',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    width: '48%',
    alignItems: 'center',
  },
  gameButtonText: {
    color: 'white',
    fontWeight: 'bold',
  },
  inviteButton: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#006AF5',
  },
  inviteButtonText: {
    color: '#006AF5',
    fontWeight: 'bold',
  },
});

export default Discovery;
