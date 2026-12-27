import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Platform,
  AppState,
  StyleSheet,
  ActivityIndicator,
  Image,
  Animated as RNAnimated,
  PanResponder,
  TouchableOpacity,
  Modal,
  useWindowDimensions,
} from 'react-native';
import Toast from 'react-native-toast-message';
import * as ImagePicker from 'expo-image-picker';
import {
  useAudioRecorder,
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorderState,
} from 'expo-audio';
import VoiceMessagePlayer from './components/VoiceMessagePlayer';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useCartStore } from '../store/cartStore';
import { connectSocket, disconnectSocket, getSocket } from '../services/chat/socket';
import { startChat } from '../utils/chatSession.mjs';
import { createRecording } from '../utils/chatRecording.mjs';
import { getMessages, sendMessage } from '../services/chat/messages';
import { useAuthStore } from '../store/authStore';

const SoundWave = () => {
  const animValues = useRef([
    new RNAnimated.Value(1),
    new RNAnimated.Value(1),
    new RNAnimated.Value(1),
    new RNAnimated.Value(1),
    new RNAnimated.Value(1),
  ]).current;

  useEffect(() => {
    const animations = animValues.map((anim, i) =>
      RNAnimated.loop(
        RNAnimated.sequence([
          RNAnimated.timing(anim, {
            toValue: 1.5 + Math.random() * 2,
            duration: 300 + Math.random() * 200,
            useNativeDriver: true,
          }),
          RNAnimated.timing(anim, {
            toValue: 1,
            duration: 300 + Math.random() * 200,
            useNativeDriver: true,
          }),
        ]),
      ),
    );
    animations.forEach((a) => a.start());
    return () => animations.forEach((a) => a.stop());
  }, []);

  return (
    <View style={styles.soundWaveContainer}>
      {animValues.map((anim, i) => (
        <RNAnimated.View
          key={i}
          style={[styles.soundWaveBar, { transform: [{ scaleY: anim }] }]}
        />
      ))}
    </View>
  );
};

const LoadingImage = ({ source, style, resizeMode, modal = false }) => {
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [source?.uri]);

  return (
    <View style={[style, styles.imageLoadingContainer]}>
      <Image
        source={failed ? require('../assets/images/komin.jpg') : source}
        onError={() => setFailed(true)}
        style={[
          style,
          loading ? { position: 'absolute', opacity: 0 } : { opacity: 1 },
        ]}
        resizeMode={resizeMode}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
      />
      {loading && (
        <View style={[styles.skeletonOverlay, style]}>
          <ActivityIndicator size={modal ? 'large' : 'small'} color="#3B82F6" />
        </View>
      )}
    </View>
  );
};

export default function Chat() {
  const focused = useIsFocused();
  const owner = useAuthStore(state => state.user?._id);
  const session = useCartStore(state => state.session);
  const ready = useCartStore(state => state.ready && state.owner === owner);
  if (!focused) return null;
  if (!owner) return <Redirect href="/auth/login" />;
  if (!ready) return <ActivityIndicator />;
  return <Conversation key={session} owner={owner} session={session} />;
}

function Conversation({ owner, session }) {
  const [input, setInput] = useState('');
  const [state, setState] = useState({ messages: [], page: 0, loading: true });
  const { messages, page, loading, fetchingMore, sending, failed, online } = state;
  const chat = useRef(null);
  const voice = useRef(null);
  const scrollTimer = useRef(null);
  const [contentHeight, setContentHeight] = useState(0);
  const [selectedMessageId, setSelectedMessageId] = useState(null);
  const [fullViewImage, setFullViewImage] = useState(null);
  const [isModalVisible, setIsModalVisible] = useState(false);

  // ── Voice Recording Setup (expo-audio) ────────────────────────────────
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder, 100);

  const slideAnim = useRef(new RNAnimated.Value(0)).current;
  const dxAnim = useRef(new RNAnimated.Value(0)).current;
  const scaleAnim = useRef(new RNAnimated.Value(1)).current;
  const isCancelled = useRef(false);
  const isMicPressed = useRef(false);
  const pressTimer = useRef(null);

  const scrollViewRef = useRef(null);
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const send = useCallback(async body => {
    const target = chat.current;
    if (!target) return;
    const result = await target.send(body);
    if (target !== chat.current) return;
    if (result === 'sent' && typeof body === 'string') setInput('');
    if (result === 'failed') Toast.show({ type: 'error', text1: 'စာပို့မရပါ။ ပို့ပြီးသားရှိမရှိ ပြန်စစ်ပါ။' });
  }, []);

  const handleSendMessage = () => {
    if (input.trim() && !sending) void send(input.trim());
  };

  const handlePickImage = async () => {
    const target = chat.current;
    if (!target || sending) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: false, quality: 1,
      });
      if (target !== chat.current || result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset?.uri) throw Error('No image');
      const data = new FormData();
      data.append('message', {
        uri: asset.uri, name: asset.fileName || asset.uri.split('/').pop() || 'image.jpg',
        type: asset.mimeType || 'image/jpeg',
      });
      await send(data);
    } catch {
      if (target === chat.current) Toast.show({ type: 'error', text1: 'ပုံရွေးမရပါ။ ပြန်စမ်းပါ။' });
    }
  };

  const handleScroll = event => {
    if (event.nativeEvent.contentOffset.y < 50 && !failed && !loading && !fetchingMore) chat.current?.more();
  };

  // ── Helper Functions ───────────────────────────────────────────────────
  const formatTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const isUserMessage = (message) => {
    return message.senderModel === 'User';
  };

  const getSenderName = (message) => {
    if (message.senderModel === 'User') {
      return message.senderId?.userName || 'You';
    }
    return message.senderId?.name || 'Admin';
  };

  const scrollToBottom = useCallback(() => {
    clearTimeout(scrollTimer.current);
    scrollTimer.current = setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, []);

  useLayoutEffect(() => {
    const active = () => useCartStore.getState().session === session &&
      useCartStore.getState().owner === owner && useAuthStore.getState().user?._id === owner;
    const instance = startChat({
      owner, active, socket: getSocket(), connect: connectSocket, release: disconnectSocket,
      fetchPage: getMessages, post: sendMessage,
      update: patch => setState(old => ({ ...old, ...patch })),
    });
    chat.current = instance;
    return () => {
      chat.current = null;
      instance.close();
      clearTimeout(scrollTimer.current);
    };
  }, [owner, session]);

  useLayoutEffect(() => {
    const pulse = RNAnimated.loop(RNAnimated.sequence([
      RNAnimated.timing(scaleAnim, { toValue: 1.2, duration: 400, useNativeDriver: true }),
      RNAnimated.timing(scaleAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
    ]));
    const capture = createRecording({
      recorder: audioRecorder,
      permission: () => AudioModule.requestRecordingPermissionsAsync(),
      mode: setAudioModeAsync,
      denied: () => Toast.show({ type: 'error', text1: 'အသံဖမ်းမရပါ။ မိုက်ခရိုဖုန်း ခွင့်ပြုချက်ကို စစ်ပါ။' }),
      onStart: () => pulse.start(),
      onStop: () => { pulse.stop(); scaleAnim.setValue(1); },
      send: uri => {
        const data = new FormData();
        data.append('message', {
          uri: Platform.OS === 'ios' ? uri.replace('file://', '') : uri,
          name: uri.split('/').pop() || 'voice.m4a', type: 'audio/m4a',
        });
        void send(data);
      },
    });
    voice.current = capture;
    const cancel = () => {
      clearTimeout(pressTimer.current);
      isMicPressed.current = false;
      isCancelled.current = true;
      void capture.finish(false);
    };
    const subscription = AppState.addEventListener('change', value => {
      if (value === 'background') cancel();
    });
    return () => {
      subscription.remove();
      voice.current = null;
      cancel();
      void capture.close();
      pulse.stop();
      dxAnim.stopAnimation();
      slideAnim.stopAnimation();
    };
  }, [audioRecorder, send, scaleAnim, dxAnim, slideAnim]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponderCapture: () => true,
        onPanResponderGrant: () => {
          isCancelled.current = false;
          slideAnim.setValue(0);
          dxAnim.setValue(0);
          isMicPressed.current = true;
          // Clear any existing timer
          if (pressTimer.current) clearTimeout(pressTimer.current);

          // Delay starting the recording by 200ms to avoid accidental taps
          pressTimer.current = setTimeout(() => {
            if (isMicPressed.current && !isCancelled.current) {
              void voice.current?.start();
            }
          }, 200);
        },
        onPanResponderMove: (evt, gestureState) => {
          if (gestureState.dx < 0) {
            dxAnim.setValue(gestureState.dx);
          }
          if (gestureState.dx < -80) {
            if (!isCancelled.current) {
              isCancelled.current = true;
              RNAnimated.timing(slideAnim, {
                toValue: 1,
                duration: 200,
                useNativeDriver: true,
              }).start();
            }
          }
        },
        onPanResponderRelease: (evt, gestureState) => {
          isMicPressed.current = false;
          if (pressTimer.current) {
            clearTimeout(pressTimer.current);
            pressTimer.current = null;
          }

          const shouldSend = gestureState.dx >= -80;
          void voice.current?.finish(shouldSend && !isCancelled.current);

          RNAnimated.spring(dxAnim, {
            toValue: 0,
            tension: 40,
            friction: 7,
            useNativeDriver: true,
          }).start();
        },
        onPanResponderTerminate: () => {
          isMicPressed.current = false;
          if (pressTimer.current) {
            clearTimeout(pressTimer.current);
            pressTimer.current = null;
          }
          void voice.current?.finish(false);
          RNAnimated.spring(dxAnim, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        },
      }),
    [],
  );

  // ── UI ─────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container}>
      {/* <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 25}
      > */}
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#000" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Customer Support</Text>
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, !online && { backgroundColor: '#888' }]} />
            <Text style={styles.statusText}>{online ? 'Online' : 'Offline'}</Text>
          </View>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      {!!failed && (
        <TouchableOpacity accessibilityRole="button" onPress={() => chat.current?.retry(failed)}>
          <Text style={{ textAlign: 'center', padding: 12 }}>စာများ ရယူမရပါ။ ပြန်စစ်မယ်</Text>
        </TouchableOpacity>
      )}
      {/* Messages */}
      <ScrollView
        ref={scrollViewRef}
        style={styles.messagesContainer}
        contentContainerStyle={styles.messagesContent}
        onContentSizeChange={(w, h) => {
          // If we are loading more messages, we want to maintain scroll position
          if (fetchingMore) {
            const heightDiff = h - contentHeight;
            scrollViewRef.current?.scrollTo({ y: heightDiff, animated: false });
          } else if (page === 1) {
            scrollToBottom();
          }
          setContentHeight(h);
        }}
        onLayout={scrollToBottom}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {fetchingMore && (
          <ActivityIndicator
            size="small"
            color="#3B82F6"
            style={{ marginVertical: 10 }}
          />
        )}
        {loading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#3B82F6" />
            <Text style={styles.loadingText}>စာများ ရယူနေပါတယ်…</Text>
          </View>
        ) : failed && !messages.length ? null : messages.length === 0 ? (
          <View style={styles.centerContainer}>
            <Ionicons name="chatbubbles-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>Start a Conversation</Text>
            <Text style={styles.emptyText}>
              Send a message to connect with our support team.
            </Text>
          </View>
        ) : (
          messages.map((message, index) => (
            <View
              key={message._id || index}
              style={[
                styles.messageContainer,
                isUserMessage(message)
                  ? styles.userMessageContainer
                  : styles.adminMessageContainer,
              ]}
            >
              {/* Show admin avatar for admin messages */}
              {!isUserMessage(message) && (
                <View style={styles.adminAvatar}>
                  <Ionicons name="headset-outline" size={16} color="#3B82F6" />
                </View>
              )}

              <View style={styles.messageBubbleWrapper}>
                <TouchableOpacity
                  onPress={() =>
                    setSelectedMessageId((prev) =>
                      prev === (message._id || index)
                        ? null
                        : message._id || index,
                    )
                  }
                >
                  <View
                    style={[
                      styles.messageBubble,
                      isUserMessage(message)
                        ? styles.userBubble
                        : styles.adminBubble,
                      message.messageType === 'image' && styles.imageBubble,
                    ]}
                  >
                    {message.messageType === 'image' ? (
                      <TouchableOpacity
                        onPress={() => {
                          setFullViewImage(message.message);
                          setIsModalVisible(true);
                        }}
                      >
                        <LoadingImage
                          source={{ uri: message.message }}
                          style={styles.chatImage}
                          resizeMode="cover"
                        />
                      </TouchableOpacity>
                    ) : message.messageType === 'voice' ? (
                      <VoiceMessagePlayer
                        uri={message.message}
                        duration={message.duration}
                        isUser={isUserMessage(message)}
                      />
                    ) : (
                      <Text
                        style={[
                          styles.messageText,
                          isUserMessage(message)
                            ? styles.userMessageText
                            : styles.adminMessageText,
                        ]}
                      >
                        {message.message}
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>

                {selectedMessageId === (message._id || index) && (
                  <View
                    style={[
                      styles.messageInfo,
                      isUserMessage(message)
                        ? styles.userMessageInfo
                        : styles.adminMessageInfo,
                    ]}
                  >
                    <Text style={styles.messageInfoText}>
                      {getSenderName(message)} • {formatTime(message.createdAt)}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Input Area */}
      <View
        style={[styles.inputContainer, { paddingBottom: insets.bottom || 12 }]}
      >
        {recorderState.isRecording ? (
          <RNAnimated.View
            style={[
              styles.recordingContainer,
              { transform: [{ translateX: dxAnim }] },
            ]}
          >
            <View style={styles.recordingInfo}>
              <Ionicons name="mic" size={20} color="#EF4444" />
              <Text style={styles.recordingDuration}>
                {Math.floor(recorderState.durationMillis / 60000)}:
                {((recorderState.durationMillis % 60000) / 1000)
                  .toFixed(0)
                  .padStart(2, '0')}
              </Text>
              <SoundWave />
            </View>
            <RNAnimated.Text
              style={[
                styles.slideCancelText,
                {
                  opacity: slideAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 0],
                  }),
                },
              ]}
            >
              Slide to cancel
            </RNAnimated.Text>
          </RNAnimated.View>
        ) : (
          <View style={styles.inputRow}>
            <TouchableOpacity
              onPress={handlePickImage}
              disabled={sending}
              style={styles.attachButton}
            >
              <Ionicons name="image-outline" size={24} color="#6B7280" />
            </TouchableOpacity>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Type a message..."
              placeholderTextColor="#9CA3AF"
              style={styles.textInput}
              multiline
              maxLength={500}
              editable={!sending}
            />
          </View>
        )}

        <View style={styles.actionButtons}>
          {recorderState.isRecording || input.trim() === '' ? (
            <RNAnimated.View
              {...panResponder.panHandlers}
              style={[
                styles.sendButton,
                styles.micButton,
                { transform: [{ scale: scaleAnim }] },
              ]}
            >
              <Ionicons name="mic" size={24} color="#fff" />
            </RNAnimated.View>
          ) : (
            <TouchableOpacity
              onPress={handleSendMessage}
              disabled={!input.trim() || sending}
              style={[
                styles.sendButton,
                input.trim() && !sending
                  ? styles.sendButtonActive
                  : styles.sendButtonDisabled,
              ]}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons
                  name="send"
                  size={20}
                  color={input.trim() && !sending ? '#fff' : '#999'}
                />
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
      {/* </KeyboardAvoidingView> */}

      {/* Full View Image Modal */}
      <Modal
        visible={isModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setIsModalVisible(false)}
        >
          <TouchableOpacity
            style={styles.modalCloseButton}
            onPress={() => setIsModalVisible(false)}
          >
            <Ionicons name="close" size={30} color="#FFF" />
          </TouchableOpacity>
          <View style={styles.modalContent}>
            {fullViewImage && (
              <LoadingImage
                source={{ uri: fullViewImage }}
                style={{ width: windowWidth, height: windowHeight }}
                resizeMode="contain"
                modal={true}
              />
            )}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  keyboardView: {
    flex: 1,
  },
  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
    backgroundColor: '#FFFFFF',
  },
  backButton: {
    padding: 8,
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
    marginRight: 4,
  },
  statusText: {
    fontSize: 12,
    color: '#6B7280',
  },
  headerSpacer: {
    width: 40,
  },
  // Messages
  messagesContainer: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  messagesContent: {
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 64,
  },
  loadingText: {
    color: '#6B7280',
    fontSize: 16,
    marginTop: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
    marginTop: 16,
  },
  emptyText: {
    color: '#6B7280',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 32,
  },
  // Message Bubbles
  messageContainer: {
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  userMessageContainer: {
    justifyContent: 'flex-end',
  },
  adminMessageContainer: {
    justifyContent: 'flex-start',
  },
  adminAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginBottom: 20,
  },
  messageBubbleWrapper: {
    maxWidth: '75%',
  },
  messageBubble: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    overflow: 'hidden',
  },
  chatImage: {
    width: 250,
    height: 250,
    borderRadius: 12,
  },
  userBubble: {
    backgroundColor: '#3B82F6',
    borderBottomRightRadius: 4,
  },
  adminBubble: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  imageBubble: {
    backgroundColor: 'transparent',
    paddingHorizontal: 0,
    paddingVertical: 0,
    borderWidth: 0,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 21,
  },
  userMessageText: {
    color: '#FFFFFF',
  },
  adminMessageText: {
    color: '#1F2937',
  },
  messageInfo: {
    marginTop: 4,
    paddingHorizontal: 4,
  },
  userMessageInfo: {
    alignItems: 'flex-end',
  },
  adminMessageInfo: {
    alignItems: 'flex-start',
  },
  messageInfoText: {
    fontSize: 11,
    color: '#9CA3AF',
  },
  // Input
  inputContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E5E5',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  inputRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  recordingContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 48,
    backgroundColor: '#F3F4F6',
    borderRadius: 24,
    paddingHorizontal: 16,
  },
  recordingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  recordingDuration: {
    fontSize: 16,
    fontWeight: '600',
    color: '#EF4444',
  },
  slideCancelText: {
    fontSize: 12,
    color: '#6B7280',
  },
  actionButtons: {
    marginBottom: 2,
  },
  attachButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
    marginBottom: 2,
  },
  micButton: {
    backgroundColor: '#EF4444',
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontSize: 16,
    maxHeight: 100,
    backgroundColor: '#F9FAFB',
    color: '#1F2937',
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonActive: {
    backgroundColor: '#3B82F6',
  },
  sendButtonDisabled: {
    backgroundColor: '#E5E7EB',
  },
  soundWaveContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginLeft: 8,
    height: 20,
  },
  soundWaveBar: {
    width: 2,
    height: 10,
    backgroundColor: '#EF4444',
    borderRadius: 1,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageLoadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  skeletonOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  fullImage: {
    width: '100%',
    height: '100%',
  },
  modalCloseButton: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 60 : 40,
    right: 20,
    zIndex: 10,
    padding: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 25,
  },
});
