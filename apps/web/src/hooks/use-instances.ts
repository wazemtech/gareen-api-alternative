'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { ApiResponse, CreateInstanceInput } from '@gareen/shared';

export interface InstanceItem {
  id: string;
  name: string;
  status: 'IDLE' | 'CONNECTING' | 'SCAN_QR' | 'CONNECTED' | 'DISCONNECTED' | 'LOGGED_OUT';
  holdDeliveryUntilReply?: boolean;
  connectionType?: string;
  qrCode?: string | null;
  phoneNumber?: string | null;
  pushName?: string | null;
  webhookUrl?: string | null;
  webhookSecret?: string | null;
  proxyUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    messageLogs: number;
  };
}

export function useInstances() {
  return useQuery({
    queryKey: ['instances'],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<InstanceItem[]>>('/instances');
      return data.data || [];
    },
    refetchInterval: 10000,
  });
}

export function useInstance(id?: string) {
  return useQuery({
    queryKey: ['instances', id],
    queryFn: async () => {
      if (!id) return null;
      const { data } = await apiClient.get<ApiResponse<InstanceItem>>(`/instances/${id}`);
      return data.data || null;
    },
    enabled: !!id,
  });
}

export function useCreateInstance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateInstanceInput) => {
      const { data } = await apiClient.post<ApiResponse<InstanceItem>>('/instances', payload);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['instances'] });
    },
  });
}

export function useTriggerQr() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (instanceId: string) => {
      const { data } = await apiClient.post<ApiResponse<{ qrCode: string | null; status: string }>>(
        `/instances/${instanceId}/qr`
      );
      return data.data;
    },
    onSuccess: (_, instanceId) => {
      queryClient.invalidateQueries({ queryKey: ['instances', instanceId] });
      queryClient.invalidateQueries({ queryKey: ['instances'] });
    },
  });
}

export function useRestartInstance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (instanceId: string) => {
      const { data } = await apiClient.post<ApiResponse>(`/instances/${instanceId}/restart`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['instances'] });
    },
  });
}

export function useDeleteInstance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (instanceId: string) => {
      const { data } = await apiClient.delete<ApiResponse>(`/instances/${instanceId}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['instances'] });
    },
  });
}

export function useRequestPairingCode() {
  return useMutation({
    mutationFn: async ({ instanceId, phoneNumber }: { instanceId: string; phoneNumber: string }) => {
      const { data } = await apiClient.post<ApiResponse<{ pairingCode: string; expiresIn: number }>>(
        `/instances/${instanceId}/pairing-code`,
        { phoneNumber }
      );
      if (!data.success && (data as any).error) {
        throw new Error((data as any).error.message || 'Failed to generate pairing code');
      }
      return data.data;
    },
  });
}

// ── 📵 Call Suppression Settings ─────────────────────────────────────────────

export interface CallSettings {
  id: string;
  disableIncomingCalls: boolean;
  simulateCalling: boolean;
  autoRejectCallMessage: string | null;
}

export function useCallSettings(instanceId: string) {
  return useQuery({
    queryKey: ['callSettings', instanceId],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<CallSettings>>(
        `/instances/${instanceId}/call-settings`
      );
      return data.data || null;
    },
    enabled: !!instanceId,
  });
}

export function useUpdateCallSettings(instanceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: Partial<Omit<CallSettings, 'id'>>) => {
      const { data } = await apiClient.patch<ApiResponse<CallSettings>>(
        `/instances/${instanceId}/call-settings`,
        payload
      );
      if (!data.success) {
        throw new Error((data as any).error?.message || 'Failed to update call settings');
      }
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['callSettings', instanceId] });
    },
  });
}
// ─────────────────────────────────────────────────────────────────────────────

export function useDeliverySettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      await apiClient.patch('/instances/' + id + '/delivery-settings', { holdDeliveryUntilReply: enabled });
    },
    onSuccess: () => { client.invalidateQueries({ queryKey: ['instances'] }); },
  });
}
