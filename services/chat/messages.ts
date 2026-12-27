import api from '../api';

export const getMessages = async (page = 1, limit = 20, options: { signal?: AbortSignal } = {}) => {
  const url = `/api/v1/messages?page=${page}&limit=${limit}`;
  const response = await api.get(url, options);
  return response.data;
};

/**
 * Send a message via HTTP POST.
 * message can be a string (text) or FormData (image).
 */
export const sendMessage = async (message: string | FormData, options: { signal?: AbortSignal } = {}) => {
  let data;
  let headers = {};

  if (message instanceof FormData) {
    data = message;
    headers = {
      'Content-Type': 'multipart/form-data',
    };
  } else {
    data = { message };
  }

  const response = await api.post('/api/v1/chat/message', data, { ...options, headers });
  return response.data;
};
