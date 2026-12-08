import { uploadFile } from '@/api/base44Client';

// Uploads a file to the app's private storage with real upload progress (0–100).
// Returns { file_uri } — same result as base44.integrations.Core.UploadPrivateFile.
export function uploadPrivateWithProgress(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/upload');
    const token = typeof window !== 'undefined' ? window.localStorage.getItem('base44_access_token') : null;
    if (token) xhr.setRequestHeader('Authorization', 'Bearer ' + token);
    xhr.responseType = 'json';
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      const res = xhr.response || {};
      if (xhr.status >= 200 && xhr.status < 300 && res.file_uri) {
        if (onProgress) onProgress(100);
        resolve(res);
      } else {
        reject(new Error(res.message || res.error || 'Upload failed. Please try again.'));
      }
    };
    xhr.onerror = () => reject(new Error('Upload failed. Please check your connection.'));
    const fd = new FormData();
    fd.append('file', file, file.name);
    xhr.send(fd);
  });
}