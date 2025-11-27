/**
 * AudioField Component
 * Form field for recording audio
 */

import React, {useState, useEffect} from 'react';
import {View, StyleSheet, Alert, Platform} from 'react-native';
import {Text, Button, Surface, IconButton, ProgressBar} from 'react-native-paper';
import AudioRecorderPlayer, {
  AVEncoderAudioQualityIOSType,
  AVEncodingOption,
  AudioEncoderAndroidType,
  AudioSet,
} from 'react-native-audio-recorder-player';
import {FormField, MediaFile} from '../../types/form';
import {getFieldLabel} from '../../utils/formUtils';
import {formatDuration} from '../../utils/dateUtils';

const audioRecorderPlayer = new AudioRecorderPlayer();

export interface AudioFieldProps {
  field: FormField;
  value: MediaFile | null | undefined;
  error?: string;
  touched?: boolean;
  disabled?: boolean;
  onChangeValue: (value: MediaFile | null) => void;
  onBlur?: () => void;
}

/**
 * AudioField Component
 */
const AudioField: React.FC<AudioFieldProps> = ({
  field,
  value,
  error,
  touched,
  disabled = false,
  onChangeValue,
  onBlur,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [recordTime, setRecordTime] = useState('00:00:00');
  const [playTime, setPlayTime] = useState('00:00:00');
  const [duration, setDuration] = useState('00:00:00');
  const [playbackProgress, setPlaybackProgress] = useState(0);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      audioRecorderPlayer.removeRecordBackListener();
      audioRecorderPlayer.removePlayBackListener();
      audioRecorderPlayer.stopRecorder();
      audioRecorderPlayer.stopPlayer();
    };
  }, []);

  // Start recording
  const startRecording = async () => {
    try {
      const audioSet: AudioSet = {
        AudioEncoderAndroid: AudioEncoderAndroidType.AAC,
        AudioSourceAndroid: 1, // MIC
        AVEncoderAudioQualityKeyIOS: AVEncoderAudioQualityIOSType.high,
        AVNumberOfChannelsKeyIOS: 2,
        AVFormatIDKeyIOS: AVEncodingOption.aac,
      };

      const path = Platform.select({
        ios: `audio_${Date.now()}.m4a`,
        android: `${Date.now()}.mp4`,
      });

      const uri = await audioRecorderPlayer.startRecorder(path, audioSet);

      audioRecorderPlayer.addRecordBackListener(e => {
        setRecordTime(
          audioRecorderPlayer.mmssss(Math.floor(e.currentPosition)),
        );
      });

      setIsRecording(true);
    } catch (error) {
      console.error('Failed to start recording', error);
      Alert.alert('Error', 'Failed to start recording');
    }
  };

  // Stop recording
  const stopRecording = async () => {
    try {
      const result = await audioRecorderPlayer.stopRecorder();
      audioRecorderPlayer.removeRecordBackListener();
      setIsRecording(false);
      setRecordTime('00:00:00');

      // Create media file object
      const audioFile: MediaFile = {
        uri: result,
        fileName: result.split('/').pop() || 'audio.m4a',
        timestamp: new Date(),
        type: Platform.OS === 'ios' ? 'audio/m4a' : 'audio/mp4',
      };

      onChangeValue(audioFile);
    } catch (error) {
      console.error('Failed to stop recording', error);
      Alert.alert('Error', 'Failed to stop recording');
    }
  };

  // Start playback
  const startPlayback = async () => {
    if (!value?.uri) return;

    try {
      await audioRecorderPlayer.startPlayer(value.uri);

      audioRecorderPlayer.addPlayBackListener(e => {
        setPlayTime(
          audioRecorderPlayer.mmssss(Math.floor(e.currentPosition)),
        );
        setDuration(audioRecorderPlayer.mmssss(Math.floor(e.duration)));
        setPlaybackProgress(e.currentPosition / e.duration);

        if (e.currentPosition === e.duration) {
          stopPlayback();
        }
      });

      setIsPlaying(true);
    } catch (error) {
      console.error('Failed to start playback', error);
      Alert.alert('Error', 'Failed to play audio');
    }
  };

  // Stop playback
  const stopPlayback = async () => {
    try {
      await audioRecorderPlayer.stopPlayer();
      audioRecorderPlayer.removePlayBackListener();
      setIsPlaying(false);
      setPlayTime('00:00:00');
      setPlaybackProgress(0);
    } catch (error) {
      console.error('Failed to stop playback', error);
    }
  };

  // Delete recording
  const deleteRecording = () => {
    Alert.alert(
      'Delete Recording',
      'Are you sure you want to delete this recording?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            if (isPlaying) {
              stopPlayback();
            }
            onChangeValue(null);
          },
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      {/* Label */}
      <Text variant="bodyMedium" style={styles.label}>
        {getFieldLabel(field)}
      </Text>

      {/* Help Text */}
      {field.helpText && (
        <Text variant="bodySmall" style={styles.helpText}>
          {field.helpText}
        </Text>
      )}

      {/* Recording UI */}
      {!value && (
        <Surface style={styles.recorderContainer} elevation={2}>
          {isRecording ? (
            <>
              <View style={styles.recordingIndicator}>
                <View style={styles.recordingDot} />
                <Text variant="titleMedium" style={styles.recordingText}>
                  Recording...
                </Text>
              </View>
              <Text variant="headlineMedium" style={styles.timer}>
                {recordTime}
              </Text>
              <Button
                mode="contained"
                icon="stop"
                onPress={stopRecording}
                style={styles.stopButton}>
                Stop Recording
              </Button>
            </>
          ) : (
            <>
              <IconButton
                icon="microphone"
                size={48}
                mode="contained"
                onPress={startRecording}
                disabled={disabled}
              />
              <Text variant="bodyMedium" style={styles.recordPrompt}>
                Tap to start recording
              </Text>
            </>
          )}
        </Surface>
      )}

      {/* Playback UI */}
      {value && (
        <Surface style={styles.playerContainer} elevation={2}>
          <View style={styles.playerHeader}>
            <IconButton
              icon={isPlaying ? 'pause' : 'play'}
              size={32}
              mode="contained"
              onPress={isPlaying ? stopPlayback : startPlayback}
              disabled={disabled}
            />
            <View style={styles.timeContainer}>
              <Text variant="bodyMedium">
                {playTime} / {duration || '00:00:00'}
              </Text>
            </View>
            {!disabled && (
              <IconButton
                icon="delete"
                size={24}
                iconColor="#c62828"
                onPress={deleteRecording}
              />
            )}
          </View>

          {isPlaying && (
            <ProgressBar
              progress={playbackProgress}
              style={styles.progressBar}
            />
          )}

          {value.fileName && (
            <Text variant="bodySmall" style={styles.fileName}>
              {value.fileName}
            </Text>
          )}
        </Surface>
      )}

      {/* Error Message */}
      {touched && error && (
        <Text variant="bodySmall" style={styles.errorText}>
          {error}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    marginBottom: 8,
    fontWeight: '500',
  },
  helpText: {
    marginBottom: 8,
    opacity: 0.7,
  },
  recorderContainer: {
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 150,
  },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  recordingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#c62828',
    marginRight: 8,
  },
  recordingText: {
    color: '#c62828',
    fontWeight: '600',
  },
  timer: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginBottom: 16,
  },
  stopButton: {
    backgroundColor: '#c62828',
  },
  recordPrompt: {
    marginTop: 12,
    opacity: 0.7,
  },
  playerContainer: {
    padding: 16,
    borderRadius: 12,
  },
  playerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeContainer: {
    flex: 1,
    alignItems: 'center',
  },
  progressBar: {
    marginVertical: 8,
    height: 4,
    borderRadius: 2,
  },
  fileName: {
    opacity: 0.7,
    textAlign: 'center',
  },
  errorText: {
    color: '#c62828',
    marginTop: 4,
  },
});

export default AudioField;
