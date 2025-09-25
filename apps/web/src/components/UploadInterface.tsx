'use client';

import { useState } from 'react';
import { Upload, File, Check, X, AlertCircle } from 'lucide-react';

export function UploadInterface() {
  const [files, setFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'success' | 'error'>('idle');

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files));
    }
  };

  const handleUpload = async () => {
    if (files.length === 0) return;

    setIsUploading(true);
    setUploadStatus('idle');

    try {
      // Process files and create documents
      const documents = await Promise.all(
        files.map(async (file, index) => {
          const text = await file.text();
          return {
            id: `${file.name}-${Date.now()}-${index}`,
            text: text.substring(0, 5000), // Limit for demo
            metadata: {
              source: file.name,
              title: file.name,
              type: file.type,
              size: file.size,
            }
          };
        })
      );

      const response = await fetch('/api/ingest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ documents }),
      });

      const data = await response.json();

      if (data.success) {
        setUploadStatus('success');
        setFiles([]);
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      setUploadStatus('error');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Upload Documents</h2>
        
        {/* File Upload Area */}
        <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
          <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <div className="space-y-2">
            <div className="text-lg font-medium text-gray-900">
              Drop files here or click to upload
            </div>
            <div className="text-sm text-gray-500">
              Supports: .txt, .md, .pdf, .docx (max 10MB each)
            </div>
          </div>
          <input
            type="file"
            multiple
            accept=".txt,.md,.pdf,.docx"
            onChange={handleFileSelect}
            className="mt-4"
          />
        </div>

        {/* Selected Files */}
        {files.length > 0 && (
          <div className="mt-6">
            <h3 className="font-medium text-gray-900 mb-3">Selected Files</h3>
            <div className="space-y-2">
              {files.map((file, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <File className="w-5 h-5 text-gray-400" />
                    <div>
                      <div className="font-medium text-gray-900">{file.name}</div>
                      <div className="text-sm text-gray-500">
                        {(file.size / 1024).toFixed(1)} KB
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setFiles(files.filter((_, i) => i !== index))}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Upload Button */}
        <div className="mt-6 flex items-center justify-between">
          <div className="text-sm text-gray-500">
            {files.length} file{files.length !== 1 ? 's' : ''} selected
          </div>
          <button
            onClick={handleUpload}
            disabled={files.length === 0 || isUploading}
            className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
          >
            {isUploading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                <span>Uploading...</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>Upload & Index</span>
              </>
            )}
          </button>
        </div>

        {/* Status Messages */}
        {uploadStatus === 'success' && (
          <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center space-x-2">
            <Check className="w-5 h-5 text-green-600" />
            <span className="text-green-800">Documents uploaded and indexed successfully!</span>
          </div>
        )}

        {uploadStatus === 'error' && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center space-x-2">
            <AlertCircle className="w-5 h-5 text-red-600" />
            <span className="text-red-800">Upload failed. Please try again.</span>
          </div>
        )}
      </div>

      {/* Demo Data Section */}
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Demo Data</h2>
        <div className="space-y-4">
          <p className="text-gray-600">
            Get started quickly with our pre-loaded demo dataset containing sample documents
            about RAG systems, machine learning, and AI research.
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 border rounded-lg">
              <div className="font-medium text-gray-900">RAG Papers</div>
              <div className="text-sm text-gray-500 mt-1">15 research papers</div>
            </div>
            <div className="p-4 border rounded-lg">
              <div className="font-medium text-gray-900">Documentation</div>
              <div className="text-sm text-gray-500 mt-1">API docs & guides</div>
            </div>
            <div className="p-4 border rounded-lg">
              <div className="font-medium text-gray-900">FAQ</div>
              <div className="text-sm text-gray-500 mt-1">Common questions</div>
            </div>
          </div>

          <button className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">
            Load Demo Data
          </button>
        </div>
      </div>
    </div>
  );
}
