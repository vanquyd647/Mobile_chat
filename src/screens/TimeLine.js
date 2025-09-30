import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  Image,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  Dimensions,
  Alert,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { Video, Audio } from 'expo-av';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import ImageViewer from 'react-native-image-zoom-viewer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AntDesign, Ionicons, Feather, MaterialIcons, FontAwesome5, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import {
  getFirestore,
  collection,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  getDoc
} from 'firebase/firestore';
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL
} from 'firebase/storage';
import { formatDistanceToNowStrict } from 'date-fns';
import { vi } from 'date-fns/locale';

const { width } = Dimensions.get('window');

const TimeLine = () => {
  const navigation = useNavigation();
  const [userData, setUserData] = useState(null);
  const [posts, setPosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [newPostText, setNewPostText] = useState('');
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [mediaType, setMediaType] = useState(null); // 'image', 'video', 'audio'
  const [modalVisible, setModalVisible] = useState(false);
  const [commentModalVisible, setCommentModalVisible] = useState(false);
  const [currentPostId, setCurrentPostId] = useState(null);
  const [commentText, setCommentText] = useState('');
  const [comments, setComments] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const videoRef = useRef(null);
  const soundRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const db = getFirestore();
  const storage = getStorage();
  // Thêm vào phần khai báo state
  const [fullscreenMedia, setFullscreenMedia] = useState(null);
  const [fullscreenModalVisible, setFullscreenModalVisible] = useState(false);
  const fullscreenVideoRef = useRef(null);
  // Thêm vào phần khai báo state
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editPostId, setEditPostId] = useState(null);
  const [editPostText, setEditPostText] = useState('');
  const [showPostOptions, setShowPostOptions] = useState(null);
  const [editSelectedMedia, setEditSelectedMedia] = useState(null);
  const [editMediaType, setEditMediaType] = useState(null);
  const [editMediaChanged, setEditMediaChanged] = useState(false);

  // Lấy thông tin người dùng từ AsyncStorage
  useEffect(() => {
    const loadUserData = async () => {
      try {
        const userDataString = await AsyncStorage.getItem('userData');
        if (userDataString) {
          const parsedUserData = JSON.parse(userDataString);
          setUserData(parsedUserData);
        }
      } catch (error) {
        console.error('Error loading user data:', error);
      }
    };

    loadUserData();
  }, []);

  useEffect(() => {
    if (!userData) return;

    const postsRef = collection(db, 'posts');
    const q = query(postsRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(q, async (querySnapshot) => {
      const postsData = [];

      for (const docSnap of querySnapshot.docs) {
        const postData = { id: docSnap.id, ...docSnap.data() };

        // Lấy thông tin người đăng bài
        if (postData.userId) {
          try {
            const userDocRef = doc(db, 'users', postData.userId);
            const userDocSnap = await getDoc(userDocRef);
            if (userDocSnap.exists()) {
              postData.userInfo = userDocSnap.data();
            }
          } catch (error) {
            console.error('Error fetching user info:', error);
          }
        }

        // Khởi tạo số lượng bình luận
        postData.commentCount = 0;

        postsData.push(postData);
      }

      setPosts(postsData);
      setIsLoading(false);
      setRefreshing(false);

      // Lắng nghe số lượng bình luận cho mỗi bài đăng
      postsData.forEach(post => {
        const commentsRef = collection(db, `posts/${post.id}/comments`);
        onSnapshot(commentsRef, (snapshot) => {
          setPosts(prevPosts =>
            prevPosts.map(p =>
              p.id === post.id
                ? { ...p, commentCount: snapshot.size }
                : p
            )
          );
        });
      });
    });

    return () => unsubscribe();
  }, [userData, refreshing]);

  // Sửa trong useEffect lấy comments
  useEffect(() => {
    if (currentPostId) {
      const commentsRef = collection(db, `posts/${currentPostId}/comments`);
      const q = query(commentsRef, orderBy('createdAt', 'asc'));

      const unsubscribe = onSnapshot(q, async (querySnapshot) => {
        const commentsData = [];

        for (const docSnap of querySnapshot.docs) {
          const commentData = { id: docSnap.id, ...docSnap.data() };

          // Lấy thông tin người comment
          if (commentData.userId) {
            try {
              const userDocRef = doc(db, 'users', commentData.userId);
              const userDocSnap = await getDoc(userDocRef);
              if (userDocSnap.exists()) {
                commentData.userInfo = userDocSnap.data();
              }
            } catch (error) {
              console.error('Error fetching commenter info:', error);
            }
          }

          commentsData.push(commentData);
        }

        setComments(commentsData);
      });

      return () => unsubscribe();
    }
  }, [currentPostId]);


  // Chọn hình ảnh từ thư viện
  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== 'granted') {
      Alert.alert('Permission denied', 'Sorry, we need camera roll permissions to make this work!');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });

    console.log('result', result);

    if (!result.canceled) {
      setSelectedMedia(result.assets[0].uri);
      setMediaType('image');
    }
  };

  // Chọn video từ thư viện
  const pickVideo = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== 'granted') {
      Alert.alert('Permission denied', 'Sorry, we need camera roll permissions to make this work!');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 1,
    });

    if (!result.canceled) {
      setSelectedMedia(result.assets[0].uri);
      setMediaType('video');
    }
  };

  // Chọn audio từ thư viện
  const pickAudio = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        copyToCacheDirectory: true,
      });

      if (result.canceled === false) {
        setSelectedMedia(result.assets[0].uri);
        setMediaType('audio');
      }
    } catch (error) {
      console.error('Error picking audio:', error);
    }
  };

  // Upload media lên Firebase Storage
  const uploadMedia = async (uri) => {
    try {
      const response = await fetch(uri);
      const blob = await response.blob();

      const fileExtension = uri.split('.').pop();
      const fileName = `${Date.now()}.${fileExtension}`;
      const storageRef = ref(storage, `posts/${userData.uid}/${fileName}`);

      await uploadBytes(storageRef, blob);
      const downloadURL = await getDownloadURL(storageRef);

      return downloadURL;
    } catch (error) {
      console.error('Error uploading media:', error);
      return null;
    }
  };

  // Đăng bài viết mới
  const handlePost = async () => {
    if ((!newPostText.trim() && !selectedMedia) || !userData) {
      Alert.alert('Lỗi', 'Vui lòng nhập nội dung hoặc chọn media để đăng bài');
      return;
    }

    setIsLoading(true);

    try {
      let mediaUrl = null;

      if (selectedMedia) {
        mediaUrl = await uploadMedia(selectedMedia);
      }

      const postData = {
        userId: userData.uid,
        text: newPostText.trim(),
        mediaUrl: mediaUrl,
        mediaType: mediaType,
        likes: [],
        shares: 0,
        createdAt: serverTimestamp(),
      };

      await addDoc(collection(db, 'posts'), postData);

      setNewPostText('');
      setSelectedMedia(null);
      setMediaType(null);
      setModalVisible(false);
    } catch (error) {
      console.error('Error creating post:', error);
      Alert.alert('Lỗi', 'Không thể đăng bài. Vui lòng thử lại sau.');
    } finally {
      setIsLoading(false);
    }
  };

  // Thích bài viết
  const handleLike = async (postId) => {
    if (!userData) return;

    try {
      const postRef = doc(db, 'posts', postId);
      const postDoc = await getDoc(postRef);

      if (postDoc.exists()) {
        const postData = postDoc.data();
        const isLiked = postData.likes.includes(userData.uid);

        if (isLiked) {
          await updateDoc(postRef, {
            likes: arrayRemove(userData.uid)
          });
        } else {
          await updateDoc(postRef, {
            likes: arrayUnion(userData.uid)
          });
        }
      }
    } catch (error) {
      console.error('Error liking post:', error);
    }
  };

  // Đăng bình luận
  // Đăng bình luận
  const handleComment = async () => {
    if (!commentText.trim() || !userData || !currentPostId) {
      return;
    }

    try {
      const commentData = {
        userId: userData.uid,
        text: commentText.trim(),
        createdAt: serverTimestamp(),
      };

      await addDoc(collection(db, `posts/${currentPostId}/comments`), commentData);

      // Cập nhật số lượng bình luận trong state posts
      setPosts(prevPosts =>
        prevPosts.map(post =>
          post.id === currentPostId
            ? { ...post, commentCount: (post.commentCount || 0) + 1 }
            : post
        )
      );

      setCommentText('');
    } catch (error) {
      console.error('Error adding comment:', error);
      Alert.alert('Lỗi', 'Không thể đăng bình luận. Vui lòng thử lại sau.');
    }
  };

  // Chia sẻ bài viết
  const handleShare = async (postId) => {
    try {
      const postRef = doc(db, 'posts', postId);
      const postDoc = await getDoc(postRef);

      if (postDoc.exists()) {
        const postData = postDoc.data();

        // Tạo bài đăng mới là bài chia sẻ
        const sharedPostData = {
          userId: userData.uid,
          text: `Đã chia sẻ một bài viết`,
          originalPost: {
            id: postId,
            userId: postData.userId,
            text: postData.text,
            mediaUrl: postData.mediaUrl,
            mediaType: postData.mediaType,
            createdAt: postData.createdAt
          },
          likes: [],
          shares: 0,
          createdAt: serverTimestamp(),
        };

        await addDoc(collection(db, 'posts'), sharedPostData);

        // Cập nhật số lượt chia sẻ của bài viết gốc
        await updateDoc(postRef, {
          shares: (postData.shares || 0) + 1
        });

        Alert.alert('Thành công', 'Bài viết đã được chia sẻ');
      }
    } catch (error) {
      console.error('Error sharing post:', error);
      Alert.alert('Lỗi', 'Không thể chia sẻ bài viết. Vui lòng thử lại sau.');
    }
  };

  // Xử lý khi nhấn nút play/pause cho audio
  const handlePlayPause = async (audioUrl) => {
    try {
      if (soundRef.current === null) {
        const { sound } = await Audio.Sound.createAsync(
          { uri: audioUrl },
          { shouldPlay: true }
        );
        soundRef.current = sound;
        setIsPlaying(true);

        sound.setOnPlaybackStatusUpdate((status) => {
          if (status.didJustFinish) {
            setIsPlaying(false);
            soundRef.current = null;
          }
        });
      } else {
        if (isPlaying) {
          await soundRef.current.pauseAsync();
        } else {
          await soundRef.current.playAsync();
        }
        setIsPlaying(!isPlaying);
      }
    } catch (error) {
      console.error('Error playing audio:', error);
    }
  };

  // Thêm hàm này vào component
  const handleOpenFullscreen = (mediaUrl, mediaType) => {
    setFullscreenMedia({ url: mediaUrl, type: mediaType });
    setFullscreenModalVisible(true);
  };

  // Thêm các hàm này vào component
  const handleDeletePost = async (postId) => {
    Alert.alert(
      "Xác nhận xóa",
      "Bạn có chắc chắn muốn xóa bài viết này?",
      [
        {
          text: "Hủy",
          style: "cancel"
        },
        {
          text: "Xóa",
          style: "destructive",
          onPress: async () => {
            try {
              setIsLoading(true);
              await deleteDoc(doc(db, 'posts', postId));
              setShowPostOptions(null);
              Alert.alert("Thành công", "Đã xóa bài viết");
            } catch (error) {
              console.error("Error deleting post:", error);
              Alert.alert("Lỗi", "Không thể xóa bài viết. Vui lòng thử lại sau.");
            } finally {
              setIsLoading(false);
            }
          }
        }
      ]
    );
  };

  const handleEditPost = (post) => {
    setEditPostId(post.id);
    setEditPostText(post.text);
    setEditSelectedMedia(post.mediaUrl);
    setEditMediaType(post.mediaType);
    setEditMediaChanged(false);
    setEditModalVisible(true);
    setShowPostOptions(null);
  };

  const saveEditedPost = async () => {
    if (!editPostText.trim() && !editSelectedMedia) {
      Alert.alert("Lỗi", "Vui lòng nhập nội dung hoặc chọn media");
      return;
    }

    try {
      setIsLoading(true);

      let updatedData = {
        text: editPostText.trim(),
        lastEdited: serverTimestamp()
      };

      // Nếu media đã thay đổi
      if (editMediaChanged) {
        // Nếu có media mới
        if (editSelectedMedia) {
          const mediaUrl = await uploadMedia(editSelectedMedia);
          updatedData.mediaUrl = mediaUrl;
          updatedData.mediaType = editMediaType;
        } else {
          // Nếu xóa media
          updatedData.mediaUrl = null;
          updatedData.mediaType = null;
        }
      }

      await updateDoc(doc(db, 'posts', editPostId), updatedData);

      setEditModalVisible(false);
      setEditPostId(null);
      setEditPostText('');
      setEditSelectedMedia(null);
      setEditMediaType(null);
      setEditMediaChanged(false);

      Alert.alert("Thành công", "Đã cập nhật bài viết");
    } catch (error) {
      console.error("Error updating post:", error);
      Alert.alert("Lỗi", "Không thể cập nhật bài viết. Vui lòng thử lại sau.");
    } finally {
      setIsLoading(false);
    }
  };

  // Chọn hình ảnh khi chỉnh sửa
  const pickEditImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== 'granted') {
      Alert.alert('Permission denied', 'Sorry, we need camera roll permissions to make this work!');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });

    if (!result.canceled) {
      setEditSelectedMedia(result.assets[0].uri);
      setEditMediaType('image');
      setEditMediaChanged(true);
    }
  };

  // Chọn video khi chỉnh sửa
  const pickEditVideo = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== 'granted') {
      Alert.alert('Permission denied', 'Sorry, we need camera roll permissions to make this work!');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 1,
    });

    if (!result.canceled) {
      setEditSelectedMedia(result.assets[0].uri);
      setEditMediaType('video');
      setEditMediaChanged(true);
    }
  };

  // Chọn audio khi chỉnh sửa
  const pickEditAudio = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        copyToCacheDirectory: true,
      });

      if (result.canceled === false) {
        setEditSelectedMedia(result.assets[0].uri);
        setEditMediaType('audio');
        setEditMediaChanged(true);
      }
    } catch (error) {
      console.error('Error picking audio:', error);
    }
  };


  // Hiển thị thời gian đăng bài
  const formatPostTime = (timestamp) => {
    if (!timestamp) return '';

    const date = timestamp.toDate();
    return formatDistanceToNowStrict(date, { addSuffix: true, locale: vi });
  };

  // Cập nhật hàm renderMedia để xử lý URL cả local và remote
  const renderMedia = (item, isEditing = false) => {
    const mediaUrl = item.mediaUrl;
    if (!mediaUrl) return null;

    // Kiểm tra nếu URL bắt đầu bằng 'file://' hoặc không có 'http', đó là local URI
    const isLocalUri = mediaUrl.startsWith('file://') || !mediaUrl.includes('http');

    switch (item.mediaType) {
      case 'image':
        return (
          <TouchableOpacity
            onPress={() => !isEditing && handleOpenFullscreen(mediaUrl, 'image')}
            activeOpacity={0.9}
          >
            <Image
              source={{ uri: mediaUrl }}
              style={styles.postImage}
              resizeMode="cover"
            />
          </TouchableOpacity>
        );
      case 'video':
        return (
          <TouchableOpacity
            onPress={() => !isEditing && handleOpenFullscreen(mediaUrl, 'video')}
            activeOpacity={0.9}
          >
            <Video
              ref={isEditing ? null : videoRef}
              source={{ uri: mediaUrl }}
              style={styles.postVideo}
              useNativeControls
              resizeMode="contain"
            />
          </TouchableOpacity>
        );
      case 'audio':
        return (
          <View style={styles.audioContainer}>
            <TouchableOpacity
              style={styles.audioButton}
              onPress={() => !isEditing && handlePlayPause(mediaUrl)}
            >
              <FontAwesome5
                name={isPlaying ? "pause" : "play"}
                size={24}
                color="#fff"
              />
            </TouchableOpacity>
            <Text style={styles.audioText}>Audio File</Text>
          </View>
        );
      default:
        return null;
    }
  };

  // Hiển thị bài đăng gốc trong bài chia sẻ
  const renderSharedPost = (originalPost) => {
    if (!originalPost) return null;

    return (
      <View style={styles.sharedPostContainer}>
        <View style={styles.sharedPostHeader}>
          <Text style={styles.sharedPostTitle}>Bài viết gốc</Text>
        </View>
        <Text style={styles.postText}>{originalPost.text}</Text>
        {originalPost.mediaUrl && (
          <View style={styles.sharedMediaContainer}>
            {originalPost.mediaType === 'image' && (
              <Image
                source={{ uri: originalPost.mediaUrl }}
                style={styles.sharedPostImage}
                resizeMode="cover"
              />
            )}
            {originalPost.mediaType === 'video' && (
              <View style={styles.sharedVideoContainer}>
                <FontAwesome5 name="video" size={24} color="#555" />
                <Text style={styles.sharedMediaText}>Video</Text>
              </View>
            )}
            {originalPost.mediaType === 'audio' && (
              <View style={styles.sharedAudioContainer}>
                <FontAwesome5 name="headphones" size={24} color="#555" />
                <Text style={styles.sharedMediaText}>Audio</Text>
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  // Render từng bài đăng
  // Cập nhật hàm renderPost
  const renderPost = ({ item }) => {
    const isLiked = item.likes?.includes(userData?.uid);
    const isOwnPost = userData?.uid === item.userId;

    return (
      <View style={styles.postContainer}>
        <View style={styles.postHeader}>
          <Image
            source={{ uri: item.userInfo?.photoURL || 'https://via.placeholder.com/150' }}
            style={styles.avatar}
          />
          <View style={styles.postHeaderInfo}>
            <Text style={styles.userName}>{item.userInfo?.name || 'Người dùng'}</Text>
            <Text style={styles.postTime}>{formatPostTime(item.createdAt)}</Text>
          </View>

          {isOwnPost && (
            <TouchableOpacity
              style={styles.postOptionsButton}
              onPress={() => setShowPostOptions(showPostOptions === item.id ? null : item.id)}
            >
              <MaterialCommunityIcons name="dots-vertical" size={24} color="#333" />
            </TouchableOpacity>
          )}
        </View>

        {showPostOptions === item.id && (
          <View style={styles.postOptionsMenu}>
            <TouchableOpacity
              style={styles.postOptionItem}
              onPress={() => handleEditPost(item)}
            >
              <Feather name="edit" size={18} color="#333" />
              <Text style={styles.postOptionText}>Chỉnh sửa</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.postOptionItem, styles.postOptionItemDelete]}
              onPress={() => handleDeletePost(item.id)}
            >
              <Feather name="trash-2" size={18} color="#e74c3c" />
              <Text style={styles.postOptionTextDelete}>Xóa</Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={styles.postText}>
          {item.text}
          {item.lastEdited && <Text style={styles.editedText}> (đã chỉnh sửa)</Text>}
        </Text>

        {renderMedia(item)}

        {item.originalPost && renderSharedPost(item.originalPost)}

        <View style={styles.postStats}>
          <Text style={styles.statsText}>
            {item.likes?.length || 0} lượt thích • {item.commentCount || 0} bình luận • {item.shares || 0} chia sẻ
          </Text>
        </View>

        <View style={styles.postActions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => handleLike(item.id)}
          >
            <AntDesign
              name={isLiked ? "heart" : "hearto"}
              size={24}
              color={isLiked ? "#e74c3c" : "#333"}
            />
            <Text style={[styles.actionText, isLiked && styles.likedText]}>Thích</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => {
              setCurrentPostId(item.id);
              setCommentModalVisible(true);
            }}
          >
            <Ionicons name="chatbubble-outline" size={24} color="#333" />
            <Text style={styles.actionText}>Bình luận</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => handleShare(item.id)}
          >
            <Feather name="share" size={24} color="#333" />
            <Text style={styles.actionText}>Chia sẻ</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // Render màn hình chính
  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Nhật ký</Text>
        <TouchableOpacity
          style={styles.createPostButton}
          onPress={() => setModalVisible(true)}
        >
          <AntDesign name="plus" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Danh sách bài đăng */}
      {isLoading ? (
        <ActivityIndicator size="large" color="#0000ff" style={styles.loader} />
      ) : (
        <FlatList

          data={posts}
          renderItem={renderPost}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.postsList}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>Chưa có bài đăng nào</Text>
            </View>
          }
          onRefresh={() => {
            setRefreshing(true);
            setIsLoading(true);
          }}
          refreshing={refreshing}
        />
      )}

      {/* Modal tạo bài đăng mới */}
      <Modal
        animationType="slide"
        transparent={false}
        visible={modalVisible}
        onRequestClose={() => {
          setModalVisible(false);
          setSelectedMedia(null);
          setMediaType(null);
        }}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Tạo bài viết mới</Text>
            <TouchableOpacity onPress={() => {
              setModalVisible(false);
              setSelectedMedia(null);
              setMediaType(null);
            }}>
              <AntDesign name="close" size={24} color="#333" />
            </TouchableOpacity>
          </View>

          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalContent}
          >
            <ScrollView>
              <View style={styles.userInfo}>
                <Image
                  source={{ uri: userData?.photoURL || 'https://via.placeholder.com/150' }}
                  style={styles.modalAvatar}
                />
                <Text style={styles.modalUserName}>{userData?.name || 'Người dùng'}</Text>
              </View>

              <TextInput
                style={styles.postInput}
                multiline
                placeholder="Bạn đang nghĩ gì?"
                value={newPostText}
                onChangeText={setNewPostText}
              />

              {selectedMedia && (
                <View style={styles.selectedMediaContainer}>
                  {mediaType === 'image' && (
                    <Image
                      source={{ uri: selectedMedia }}
                      style={styles.selectedImage}
                      resizeMode="cover"
                    />
                  )}

                  {mediaType === 'video' && (
                    <Video
                      source={{ uri: selectedMedia }}
                      style={styles.selectedVideo}
                      useNativeControls
                      resizeMode="contain"
                    />
                  )}

                  {mediaType === 'audio' && (
                    <View style={styles.selectedAudio}>
                      <FontAwesome5 name="file-audio" size={40} color="#4CAF50" />
                      <Text style={styles.audioFileName}>Audio File</Text>
                    </View>
                  )}

                  <TouchableOpacity
                    style={styles.removeMediaButton}
                    onPress={() => {
                      setSelectedMedia(null);
                      setMediaType(null);
                    }}
                  >
                    <AntDesign name="closecircle" size={24} color="#e74c3c" />
                  </TouchableOpacity>
                </View>
              )}

              <View style={styles.mediaButtons}>
                <TouchableOpacity style={styles.mediaButton} onPress={pickImage}>
                  <MaterialIcons name="photo" size={24} color="#4CAF50" />
                  <Text style={styles.mediaButtonText}>Ảnh</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.mediaButton} onPress={pickVideo}>
                  <MaterialIcons name="videocam" size={24} color="#2196F3" />
                  <Text style={styles.mediaButtonText}>Video</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.mediaButton} onPress={pickAudio}>
                  <FontAwesome5 name="headphones" size={24} color="#9C27B0" />
                  <Text style={styles.mediaButtonText}>Âm thanh</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            <TouchableOpacity
              style={[
                styles.postButton,
                (!newPostText.trim() && !selectedMedia) && styles.disabledButton
              ]}
              onPress={handlePost}
              disabled={(!newPostText.trim() && !selectedMedia) || isLoading}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.postButtonText}>Đăng bài</Text>
              )}
            </TouchableOpacity>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Modal bình luận */}
      <Modal
        animationType="slide"
        transparent={false}
        visible={commentModalVisible}
        onRequestClose={() => {
          setCommentModalVisible(false);
          setCurrentPostId(null);
          setComments([]);
        }}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Bình luận</Text>
            <TouchableOpacity onPress={() => {
              setCommentModalVisible(false);
              setCurrentPostId(null);
              setComments([]);
            }}>
              <AntDesign name="close" size={24} color="#333" />
            </TouchableOpacity>
          </View>

          <FlatList
            data={comments}
            renderItem={({ item }) => (
              <View style={styles.commentItem}>
                <Image
                  source={{ uri: item.userInfo?.photoURL || 'https://via.placeholder.com/150' }}
                  style={styles.commentAvatar}
                />
                <View style={styles.commentContent}>
                  <Text style={styles.commentUserName}>{item.userInfo?.name || 'Người dùng'}</Text>
                  <Text style={styles.commentText}>{item.text}</Text>
                  <Text style={styles.commentTime}>
                    {item.createdAt ? formatPostTime(item.createdAt) : ''}
                  </Text>
                </View>
              </View>
            )}
            keyExtractor={(item) => item.id}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>Chưa có bình luận nào</Text>
              </View>
            }
            contentContainerStyle={styles.commentsList}
          />

          <View style={styles.commentInputContainer}>
            <Image
              source={{ uri: userData?.photoURL || 'https://via.placeholder.com/150' }}
              style={styles.commentInputAvatar}
            />
            <TextInput
              style={styles.commentInput}
              placeholder="Viết bình luận..."
              value={commentText}
              onChangeText={setCommentText}
            />
            <TouchableOpacity
              style={[
                styles.sendButton,
                !commentText.trim() && styles.disabledSendButton
              ]}
              onPress={handleComment}
              disabled={!commentText.trim()}
            >
              <Ionicons
                name="send"
                size={24}
                color={commentText.trim() ? "#2196F3" : "#ccc"}
              />
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
      {/* Modal xem media toàn màn hình */}
      {/* Modal xem media toàn màn hình */}
      <Modal
        visible={fullscreenModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          setFullscreenModalVisible(false);
          setFullscreenMedia(null);
        }}
      >
        <View style={styles.fullscreenContainer}>
          <TouchableOpacity
            style={styles.fullscreenCloseButton}
            onPress={() => {
              setFullscreenModalVisible(false);
              setFullscreenMedia(null);
            }}
          >
            <AntDesign name="close" size={28} color="#fff" />
          </TouchableOpacity>

          {fullscreenMedia?.type === 'image' && (
            <ImageViewer
              imageUrls={[{ url: fullscreenMedia.url }]}
              enableSwipeDown={true}
              onSwipeDown={() => {
                setFullscreenModalVisible(false);
                setFullscreenMedia(null);
              }}
              backgroundColor="rgba(0,0,0,0.9)"
              renderIndicator={() => null}
            />
          )}

          {fullscreenMedia?.type === 'video' && (
            <Video
              ref={fullscreenVideoRef}
              source={{ uri: fullscreenMedia.url }}
              style={styles.fullscreenVideo}
              useNativeControls
              resizeMode="contain"
              shouldPlay
            />
          )}
        </View>
      </Modal>
      {/* Modal chỉnh sửa bài viết */}
      {/* Modal chỉnh sửa bài viết */}
      <Modal
        animationType="slide"
        transparent={false}
        visible={editModalVisible}
        onRequestClose={() => {
          setEditModalVisible(false);
          setEditPostId(null);
          setEditPostText('');
          setEditSelectedMedia(null);
          setEditMediaType(null);
          setEditMediaChanged(false);
        }}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Chỉnh sửa bài viết</Text>
            <TouchableOpacity onPress={() => {
              setEditModalVisible(false);
              setEditPostId(null);
              setEditPostText('');
              setEditSelectedMedia(null);
              setEditMediaType(null);
              setEditMediaChanged(false);
            }}>
              <AntDesign name="close" size={24} color="#333" />
            </TouchableOpacity>
          </View>

          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalContent}
          >
            <ScrollView>
              <TextInput
                style={styles.postInput}
                multiline
                placeholder="Nội dung bài viết"
                value={editPostText}
                onChangeText={setEditPostText}
              />

              {editSelectedMedia && (
                <View style={styles.selectedMediaContainer}>
                  {editMediaType === 'image' && (
                    <Image
                      source={{ uri: editSelectedMedia }}
                      style={styles.selectedImage}
                      resizeMode="cover"
                    />
                  )}

                  {editMediaType === 'video' && (
                    <Video
                      source={{ uri: editSelectedMedia }}
                      style={styles.selectedVideo}
                      useNativeControls
                      resizeMode="contain"
                    />
                  )}

                  {editMediaType === 'audio' && (
                    <View style={styles.selectedAudio}>
                      <FontAwesome5 name="file-audio" size={40} color="#4CAF50" />
                      <Text style={styles.audioFileName}>Audio File</Text>
                    </View>
                  )}

                  <TouchableOpacity
                    style={styles.removeMediaButton}
                    onPress={() => {
                      setEditSelectedMedia(null);
                      setEditMediaType(null);
                      setEditMediaChanged(true);
                    }}
                  >
                    <AntDesign name="closecircle" size={24} color="#e74c3c" />
                  </TouchableOpacity>
                </View>
              )}

              {!editSelectedMedia && (
                <View style={styles.mediaButtons}>
                  <TouchableOpacity style={styles.mediaButton} onPress={pickEditImage}>
                    <MaterialIcons name="photo" size={24} color="#4CAF50" />
                    <Text style={styles.mediaButtonText}>Ảnh</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.mediaButton} onPress={pickEditVideo}>
                    <MaterialIcons name="videocam" size={24} color="#2196F3" />
                    <Text style={styles.mediaButtonText}>Video</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.mediaButton} onPress={pickEditAudio}>
                    <FontAwesome5 name="headphones" size={24} color="#9C27B0" />
                    <Text style={styles.mediaButtonText}>Âm thanh</Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>

            <View style={styles.editButtonsContainer}>
              <TouchableOpacity
                style={styles.cancelEditButton}
                onPress={() => {
                  setEditModalVisible(false);
                  setEditPostId(null);
                  setEditPostText('');
                  setEditSelectedMedia(null);
                  setEditMediaType(null);
                  setEditMediaChanged(false);
                }}
              >
                <Text style={styles.cancelEditButtonText}>Hủy</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.saveEditButton,
                  (!editPostText.trim() && !editSelectedMedia) && styles.disabledButton
                ]}
                onPress={saveEditedPost}
                disabled={(!editPostText.trim() && !editSelectedMedia) || isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveEditButtonText}>Lưu</Text>
                )}
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  createPostButton: {
    backgroundColor: '#2196F3',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  postsList: {
    paddingBottom: 200,
    padding: 8,
  },
  postContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  postHeaderInfo: {
    marginLeft: 12,
  },
  userName: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  postTime: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  postText: {
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 12,
  },
  postImage: {
    width: '100%',
    height: 300,
    borderRadius: 12,
    marginBottom: 12,
  },
  postVideo: {
    width: '100%',
    height: 300,
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: '#000',
  },
  audioContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  audioButton: {
    backgroundColor: '#2196F3',
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  audioText: {
    fontSize: 16,
    color: '#333',
  },
  postStats: {
    paddingVertical: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
    marginBottom: 8,
  },
  statsText: {
    fontSize: 14,
    color: '#666',
  },
  postActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 8,
  },
  actionText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#333',
  },
  likedText: {
    color: '#e74c3c',
  },
  sharedPostContainer: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  sharedPostHeader: {
    marginBottom: 8,
  },
  sharedPostTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#666',
  },
  sharedMediaContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  sharedPostImage: {
    width: '100%',
    height: 150,
    borderRadius: 8,
  },
  sharedVideoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#e0e0e0',
    borderRadius: 8,
  },
  sharedAudioContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#e0e0e0',
    borderRadius: 8,
  },
  sharedMediaText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#555',
  },
  emptyContainer: {
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalContent: {
    flex: 1,
    padding: 16,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  modalUserName: {
    marginLeft: 12,
    fontSize: 16,
    fontWeight: 'bold',
  },
  postInput: {
    fontSize: 16,
    minHeight: 100,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  selectedMediaContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  selectedImage: {
    width: '100%',
    height: 250,
    borderRadius: 12,
  },
  selectedVideo: {
    width: '100%',
    height: 250,
    borderRadius: 12,
    backgroundColor: '#000',
  },
  selectedAudio: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    borderRadius: 12,
    padding: 24,
    justifyContent: 'center',
  },
  audioFileName: {
    marginLeft: 12,
    fontSize: 16,
  },
  removeMediaButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    borderRadius: 15,
    padding: 4,
  },
  mediaButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  mediaButton: {
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    width: width / 3.5,
  },
  mediaButtonText: {
    marginTop: 4,
    fontSize: 14,
  },
  postButton: {
    backgroundColor: '#2196F3',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
  postButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  commentsList: {
    padding: 16,
  },
  commentItem: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  commentAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  commentContent: {
    marginLeft: 12,
    flex: 1,
    backgroundColor: '#f0f0f0',
    padding: 12,
    borderRadius: 12,
  },
  commentUserName: {
    fontWeight: 'bold',
    marginBottom: 4,
  },
  commentText: {
    fontSize: 14,
    lineHeight: 20,
  },
  commentTime: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  commentInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  commentInputAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  commentInput: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginHorizontal: 12,
    fontSize: 14,
  },
  sendButton: {
    padding: 8,
  },
  disabledSendButton: {
    opacity: 0.5,
  },
  // Thêm vào cuối đối tượng styles
  fullscreenContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenCloseButton: {
    position: 'absolute',
    top: 40,
    right: 20,
    zIndex: 999,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 20,
    padding: 8,
  },
  fullscreenImage: {
    width: Dimensions.get('window').width,
    height: Dimensions.get('window').height,
  },
  fullscreenVideo: {
    width: Dimensions.get('window').width,
    height: Dimensions.get('window').height * 0.7,
  },
  // Thêm vào đối tượng styles
  postOptionsButton: {
    marginLeft: 'auto',
    padding: 8,
  },
  postOptionsMenu: {
    position: 'absolute',
    right: 16,
    top: 60,
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
    zIndex: 10,
  },
  postOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  postOptionItemDelete: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    marginTop: 4,
    paddingTop: 10,
  },
  postOptionText: {
    fontSize: 16,
    marginLeft: 10,
    color: '#333',
  },
  postOptionTextDelete: {
    fontSize: 16,
    marginLeft: 10,
    color: '#e74c3c',
  },
  editedText: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#666',
  },
  editModalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  editModalContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    width: '90%',
    maxHeight: '80%',
  },
  editModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  editModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  editPostInput: {
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    minHeight: 120,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  editModalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  cancelEditButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginRight: 12,
  },
  cancelEditButtonText: {
    fontSize: 16,
    color: '#666',
  },
  saveEditButton: {
    backgroundColor: '#2196F3',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  saveEditButtonText: {
    fontSize: 16,
    color: '#fff',
    fontWeight: 'bold',
  },
  // Thêm vào đối tượng styles
  editButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  cancelEditButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
  },
  cancelEditButtonText: {
    fontSize: 16,
    color: '#666',
  },
  saveEditButton: {
    flex: 1,
    backgroundColor: '#2196F3',
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
    marginLeft: 8,
  },
  saveEditButtonText: {
    fontSize: 16,
    color: '#fff',
    fontWeight: 'bold',
  },



});

export default TimeLine;
