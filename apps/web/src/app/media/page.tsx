'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useInstances } from '../../hooks/use-instances';
import { apiClient } from '../../lib/api-client';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/card';
import {
  Music,
  Mic,
  Square,
  Play,
  Pause,
  UploadCloud,
  FileText,
  Image as ImageIcon,
  Video,
  Send,
  CheckCircle2,
  AlertCircle,
  Radio,
  Copy,
  Check,
  Smartphone,
  Layers,
} from 'lucide-react';

type StudioTab = 'VOICE_RECORDER' | 'FILE_UPLOAD' | 'URL_SENDER' | 'BROADCAST_FANOUT';

export default function MediaStudioPage() {
  const { data: instances } = useInstances();
  const [selectedInstanceId, setSelectedInstanceId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<StudioTab>('VOICE_RECORDER');
  const [to, setTo] = useState('03230284330');

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<any>(null);

  // File Upload Dropzone state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileCaption, setFileCaption] = useState('');
  const [uploadedMediaId, setUploadedMediaId] = useState<string | null>(null);

  // URL / Local path state
  const [urlOrPath, setUrlOrPath] = useState('');
  const [mediaType, setMediaType] = useState<'IMAGE' | 'VIDEO' | 'AUDIO' | 'VOICE' | 'DOCUMENT'>('IMAGE');
  const [urlCaption, setUrlCaption] = useState('');

  // Fanout broadcast state
  const [broadcastNumbers, setBroadcastNumbers] = useState('03230284330, 03252723032');
  const [fanoutMediaId, setFanoutMediaId] = useState('');
  const [broadcastCaption, setBroadcastCaption] = useState('');

  // Execution states
  const [isProcessing, setIsProcessing] = useState(false);
  const [feedback, setFeedback] = useState<{
    success: boolean;
    title: string;
    details?: string;
    mediaId?: string;
    timestamp: string;
  } | null>(null);

  // Set default connected instance
  useEffect(() => {
    if (instances && instances.length > 0 && !selectedInstanceId) {
      const connected = instances.find((i) => i.status === 'CONNECTED');
      if (connected) setSelectedInstanceId(connected.id);
      else setSelectedInstanceId(instances[0].id);
    }
  }, [instances, selectedInstanceId]);

  // Cleanup timer
  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, []);

  // Voice recorder start
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start(100);
      setIsRecording(true);
      setRecordSeconds(0);
      timerIntervalRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch (err: any) {
      alert(`Microphone access error: ${err.message || err}`);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      clearInterval(timerIntervalRef.current);
    }
  };

  // 1. Send Recorded Voice Note (Uploads WebM, transcode Opus, sends PTT)
  const handleSendVoiceNote = async () => {
    if (!audioBlob || !selectedInstanceId) return;
    setIsProcessing(true);
    setFeedback(null);

    try {
      const formData = new FormData();
      formData.append('to', to);
      formData.append('file', audioBlob, 'voicenote.webm');

      const sendRes = await apiClient.post(
        `/instances/${selectedInstanceId}/send-voice-upload`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );

      setFeedback({
        success: true,
        title: 'Voice Note Dispatched Successfully!',
        details: `Message ID: ${sendRes.data?.data?.messageId || 'QUEUED'} | WhatsApp PTT transcoding queued`,
        timestamp: new Date().toLocaleTimeString(),
      });
    } catch (err: any) {
      setFeedback({
        success: false,
        title: 'Failed to Send Voice Note',
        details: err?.response?.data?.error?.message || err?.message || 'Check instance connection',
        timestamp: new Date().toLocaleTimeString(),
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // 2. Upload file directly to CDN
  const handleUploadFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !selectedInstanceId) return;
    setIsProcessing(true);
    setFeedback(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const uploadRes = await apiClient.post(
        `/instances/${selectedInstanceId}/upload-file`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );

      const mediaId = uploadRes.data?.data?.mediaId;
      setUploadedMediaId(mediaId);
      setFanoutMediaId(mediaId);

      // Send to recipient
      const sendRes = await apiClient.post(`/instances/${selectedInstanceId}/send-preuploaded`, {
        to,
        mediaId,
        caption: fileCaption || undefined,
      });

      setFeedback({
        success: true,
        title: 'File Uploaded & Delivered!',
        details: `Dispatched to ${to}. Media ID saved for broadcasting.`,
        mediaId,
        timestamp: new Date().toLocaleTimeString(),
      });
    } catch (err: any) {
      setFeedback({
        success: false,
        title: 'Upload Failed',
        details: err?.response?.data?.error?.message || err?.message || 'File upload error',
        timestamp: new Date().toLocaleTimeString(),
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // 3. Send by Web URL or Local Path
  const handleSendByUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlOrPath.trim() || !selectedInstanceId) return;
    setIsProcessing(true);
    setFeedback(null);

    try {
      let endpoint = '';
      let payload: any = {};

      if (mediaType === 'VOICE') {
        endpoint = `/instances/${selectedInstanceId}/send-voice`;
        payload = { to, urlFile: urlOrPath.trim() };
      } else {
        endpoint = `/instances/${selectedInstanceId}/send-file-by-url`;
        payload = {
          to,
          urlFile: urlOrPath.trim(),
          caption: urlCaption || undefined,
        };
      }

      const res = await apiClient.post(endpoint, payload);
      setFeedback({
        success: true,
        title: 'Media Dispatched via Engine!',
        details: `Message ID: ${res.data?.data?.messageId} | Status: QUEUED`,
        timestamp: new Date().toLocaleTimeString(),
      });
    } catch (err: any) {
      setFeedback({
        success: false,
        title: 'Dispatch Failed',
        details: err?.response?.data?.error?.message || err?.message || 'Network error',
        timestamp: new Date().toLocaleTimeString(),
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // 4. Fanout broadcast
  const handleBroadcastFanout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fanoutMediaId.trim() || !selectedInstanceId) return;
    setIsProcessing(true);
    setFeedback(null);

    const rawNumbers = broadcastNumbers.split(',').map((n) => n.trim()).filter(Boolean);
    if (rawNumbers.length === 0) return;

    try {
      let queuedCount = 0;
      for (const num of rawNumbers) {
        await apiClient.post(`/instances/${selectedInstanceId}/send-preuploaded`, {
          to: num,
          mediaId: fanoutMediaId.trim(),
          caption: broadcastCaption || undefined,
        });
        queuedCount++;
      }

      setFeedback({
        success: true,
        title: `Broadcast Relay Queued (${queuedCount} Contacts)!`,
        details: `Dispatched ${queuedCount} binary messages with zero redundant re-upload.`,
        mediaId: fanoutMediaId,
        timestamp: new Date().toLocaleTimeString(),
      });
    } catch (err: any) {
      setFeedback({
        success: false,
        title: 'Broadcast Partial Failure',
        details: err?.response?.data?.error?.message || err?.message || 'Failed during fan-out',
        timestamp: new Date().toLocaleTimeString(),
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center space-x-3">
            <span>Media & voice</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Send files, stickers and voice messages through your connected accounts.
          </p>
        </div>

        {/* Instance Selector */}
        <div className="flex items-center space-x-2 bg-background border border-border rounded-xl px-3 py-1.5 self-start sm:self-auto">
          <Smartphone className="h-4 w-4 text-secondary-foreground" />
          <div className="text-xs">
            <span className="text-muted-foreground mr-1.5">Instance:</span>
            <select
              value={selectedInstanceId}
              onChange={(e) => setSelectedInstanceId(e.target.value)}
              className="bg-transparent text-foreground font-medium focus:outline-none cursor-pointer"
            >
              {instances?.map((i) => (
                <option key={i.id} value={i.id} className="bg-background text-foreground">
                  {i.name} ({i.status})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="console-tabs">
        <button
          type="button"
          aria-pressed={activeTab === 'VOICE_RECORDER'}
          onClick={() => setActiveTab('VOICE_RECORDER')}
          className={`flex items-center justify-center space-x-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all ${
            activeTab === 'VOICE_RECORDER'
              ? 'bg-primary text-foreground font-bold shadow-md shadow-amber-500/20'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Mic className="h-4 w-4" />
          <span>PTT Voice Recorder</span>
        </button>

        <button
          type="button"
          aria-pressed={activeTab === 'FILE_UPLOAD'}
          onClick={() => setActiveTab('FILE_UPLOAD')}
          className={`flex items-center justify-center space-x-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all ${
            activeTab === 'FILE_UPLOAD'
              ? 'bg-primary text-foreground font-bold shadow-md shadow-amber-500/20'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <UploadCloud className="h-4 w-4" />
          <span>Upload File (CDN)</span>
        </button>

        <button
          type="button"
          aria-pressed={activeTab === 'URL_SENDER'}
          onClick={() => setActiveTab('URL_SENDER')}
          className={`flex items-center justify-center space-x-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all ${
            activeTab === 'URL_SENDER'
              ? 'bg-primary text-foreground font-bold shadow-md shadow-amber-500/20'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <FileText className="h-4 w-4" />
          <span>URL & Path Relay</span>
        </button>

        <button
          type="button"
          aria-pressed={activeTab === 'BROADCAST_FANOUT'}
          onClick={() => setActiveTab('BROADCAST_FANOUT')}
          className={`flex items-center justify-center space-x-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all ${
            activeTab === 'BROADCAST_FANOUT'
              ? 'bg-primary text-foreground font-bold shadow-md shadow-amber-500/20'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>Broadcast Fan-Out</span>
        </button>
      </div>

      {/* Recipient Input for tabs 1, 2, 3 */}
      {activeTab !== 'BROADCAST_FANOUT' && (
        <div className="bg-background border border-border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1">
            <label className="text-xs font-medium text-foreground block mb-1">Target Phone Number *</label>
            <input
              type="text"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="e.g. 03230284330"
              className="w-full sm:max-w-md rounded-lg border border-border bg-background px-3.5 py-1.5 text-xs text-foreground font-mono focus:border-primary focus:outline-none"
            />
          </div>
          <div className="flex items-center space-x-2 self-end sm:self-auto">
            <span className="text-[11px] text-muted-foreground">Quick:</span>
            <button
              type="button"
              onClick={() => setTo('03230284330')}
              className="text-[11px] font-mono text-secondary-foreground hover:underline px-2 py-0.5 bg-primary/10 rounded"
            >
              03230284330
            </button>
            <button
              type="button"
              onClick={() => setTo('923252723032')}
              className="text-[11px] font-mono text-secondary-foreground hover:underline px-2 py-0.5 bg-primary/10 rounded"
            >
              03252723032
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: PTT VOICE RECORDER */}
      {activeTab === 'VOICE_RECORDER' && (
        <Card className="border-border bg-background">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2 text-base text-foreground">
              <Mic className="h-5 w-5 text-secondary-foreground" />
              <span>Voice recorder</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Record a message, listen to it, then send it to the recipient.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-col items-center justify-center py-8 space-y-4">
              {/* Record Button */}
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startRecording}
                  aria-label="Start recording"
                  className="h-16 w-16 rounded-full bg-primary flex items-center justify-center text-primary-foreground hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <Mic className="h-9 w-9" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  aria-label="Stop recording"
                  className="h-16 w-16 rounded-full bg-primary flex items-center justify-center text-primary-foreground hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <Square className="h-8 w-8" />
                </button>
              )}

              <div className="text-center">
                <p className="text-sm font-semibold text-foreground">
                  {isRecording ? 'Recording Voice Note...' : audioBlob ? 'Voice Note Ready' : 'Click Mic to Record'}
                </p>
                <p className="text-xs font-mono text-muted-foreground mt-1">
                  Duration: {Math.floor(recordSeconds / 60)}:{String(recordSeconds % 60).padStart(2, '0')}
                </p>
              </div>

              {/* Waveform Animation Mockup */}
              {isRecording && (
                <div className="flex items-center space-x-1 h-8 pt-2">
                  {[40, 70, 30, 90, 60, 100, 50, 80, 45, 95, 35, 75, 55, 85].map((h, i) => (
                    <div
                      key={i}
                      className="w-1 rounded-full bg-primary animate-pulse"
                      style={{
                        height: `${h}%`,
                        animationDelay: `${i * 70}ms`,
                      }}
                    />
                  ))}
                </div>
              )}

              {/* Audio Playback Preview */}
              {audioUrl && !isRecording && (
                <div className="w-full max-w-sm pt-2">
                  <audio src={audioUrl} controls className="w-full h-10" />
                </div>
              )}
            </div>

            <Button
              onClick={handleSendVoiceNote}
              disabled={!audioBlob || isProcessing || isRecording}
              className="w-full py-3 bg-gradient-to-r from-primary to-primary hover:from-primary hover:to-primary text-foreground font-bold shadow-lg shadow-amber-500/20"
            >
              <Send className="h-4 w-4 mr-2" />
              <span>{isProcessing ? 'Transcoding & Uploading...' : 'Send voice message'}</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* TAB 2: FILE UPLOAD DROPZONE */}
      {activeTab === 'FILE_UPLOAD' && (
        <Card className="border-border">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2 text-base text-foreground">
              <UploadCloud className="h-5 w-5 text-secondary-foreground" />
              <span>WhatsApp CDN Direct File Upload</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Upload images, videos, audio, or PDFs up to 100MB directly to WhatsApp media storage servers.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUploadFile} className="space-y-4">
              {/* Dropzone */}
              <div
                className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors ${
                  selectedFile
                    ? 'border-primary bg-primary/5'
                    : 'border-border hover:border-border bg-background'
                }`}
              >
                <input
                  type="file"
                  id="media-file-input"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setSelectedFile(e.target.files[0]);
                    }
                  }}
                  className="hidden"
                />
                <label
                  htmlFor="media-file-input"
                  className="cursor-pointer flex flex-col items-center space-y-2"
                >
                  <UploadCloud className="h-10 w-10 text-muted-foreground" />
                  <span className="text-sm font-semibold text-foreground">
                    {selectedFile ? selectedFile.name : 'Click to select or drag & drop file'}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {selectedFile
                      ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • ${selectedFile.type || 'binary'}`
                      : 'Supports PNG, JPG, MP4, MP3, PDF, DOCX (Up to 100MB)'}
                  </span>
                </label>
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">Caption (Optional)</label>
                <input
                  type="text"
                  placeholder="Add a message caption..."
                  value={fileCaption}
                  onChange={(e) => setFileCaption(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
                />
              </div>

              <Button
                type="submit"
                disabled={!selectedFile || isProcessing}
                className="w-full py-2.5 bg-primary hover:bg-primary text-foreground font-bold"
              >
                <Send className="h-4 w-4 mr-2" />
                <span>{isProcessing ? 'Uploading to WhatsApp MMG...' : 'Upload & Send to WhatsApp'}</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: URL & LOCAL PATH SENDER */}
      {activeTab === 'URL_SENDER' && (
        <Card className="border-border">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2 text-base text-foreground">
              <FileText className="h-5 w-5 text-secondary-foreground" />
              <span>Send by Web URL or Local Disk Path</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Fastify downloads web links or reads server hard drive paths (<code className="text-foreground">C:\Users\...</code>) and streams to WhatsApp.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSendByUrl} className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {(['IMAGE', 'VIDEO', 'AUDIO', 'VOICE', 'DOCUMENT'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setMediaType(t)}
                    className={`py-2 px-2 rounded-lg text-xs font-medium border text-center transition-colors ${
                      mediaType === t
                        ? 'border-primary bg-primary/10 text-foreground'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  File URL or Server File Path *
                </label>
                <input
                  type="text"
                  required
                  placeholder="https://images.unsplash.com/photo... or C:\Users\Wasee\Downloads\audio.mp3"
                  value={urlOrPath}
                  onChange={(e) => setUrlOrPath(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-mono text-foreground focus:border-primary focus:outline-none"
                />
              </div>

              {mediaType !== 'VOICE' && (
                <div>
                  <label className="text-xs font-medium text-foreground block mb-1">Caption</label>
                  <input
                    type="text"
                    placeholder="Check out this file..."
                    value={urlCaption}
                    onChange={(e) => setUrlCaption(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>
              )}

              <Button
                type="submit"
                disabled={!urlOrPath.trim() || isProcessing}
                className="w-full py-2.5 bg-primary hover:bg-primary text-foreground font-bold"
              >
                <Send className="h-4 w-4 mr-2" />
                <span>{isProcessing ? 'Streaming Media...' : 'Dispatch Media to Queue'}</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB 4: BROADCAST FAN-OUT (ZERO-REUPLOAD) */}
      {activeTab === 'BROADCAST_FANOUT' && (
        <Card className="border-border">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2 text-base text-foreground">
              <Layers className="h-5 w-5 text-secondary-foreground" />
              <span>Zero-Reupload Binary Relay Broadcast</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Dispatches a pre-uploaded media pointer (<code className="text-foreground">mediaId</code>) to hundreds of recipients without uploading multiple times.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleBroadcastFanout} className="space-y-4">
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  WhatsApp CDN Media ID *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. wa_media_1789395155890"
                  value={fanoutMediaId}
                  onChange={(e) => setFanoutMediaId(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-mono text-secondary-foreground focus:border-primary focus:outline-none"
                />
                <span className="text-[11px] text-muted-foreground mt-1 block">
                  Generated when a file is pre-uploaded via the &quot;Upload File&quot; tab. Cached for 7 days.
                </span>
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Recipient Phone Numbers (Comma-separated) *
                </label>
                <textarea
                  required
                  rows={3}
                  value={broadcastNumbers}
                  onChange={(e) => setBroadcastNumbers(e.target.value)}
                  placeholder="03230284330, 03252723032, 03001234567"
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-mono text-foreground focus:border-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">Broadcast Caption</label>
                <input
                  type="text"
                  placeholder="Urgent campaign notice..."
                  value={broadcastCaption}
                  onChange={(e) => setBroadcastCaption(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
                />
              </div>

              <Button
                type="submit"
                disabled={!fanoutMediaId.trim() || isProcessing}
                className="w-full py-2.5 bg-gradient-to-r from-primary to-primary hover:from-primary hover:to-primary text-foreground font-bold shadow-lg shadow-amber-500/20"
              >
                <Send className="h-4 w-4 mr-2" />
                <span>{isProcessing ? 'Queueing Broadcast...' : 'Send broadcast'}</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Response Feedback */}
      {feedback && (
        <div
          className={`rounded-xl border p-4 text-xs animate-in fade-in duration-200 ${
            feedback.success
              ? 'border-primary/30 bg-primary/5 text-foreground'
              : 'border-primary/30 bg-primary/5 text-foreground'
          }`}
        >
          <div className="flex items-center space-x-2 font-bold mb-1">
            {feedback.success ? (
              <CheckCircle2 className="h-4 w-4 text-secondary-foreground" />
            ) : (
              <AlertCircle className="h-4 w-4 text-primary" />
            )}
            <span>{feedback.title}</span>
          </div>
          {feedback.details && <p className="text-xs text-foreground mt-1">{feedback.details}</p>}
          {feedback.mediaId && (
            <p className="font-mono text-[11px] text-foreground mt-1">
              Cached Media ID: <code>{feedback.mediaId}</code>
            </p>
          )}
          <span className="text-[10px] text-muted-foreground mt-1 block">Logged at {feedback.timestamp}</span>
        </div>
      )}
    </div>
  );
}
