import React, { useRef, useState } from "react";
import { Upload, X, CheckCircle, XCircle } from "lucide-react";

const UploadPopup = ({ open, setOpen }: any) => {
  const fileInput = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(1); // 1=select, 2=uploading, 3=done
  const [files, setFiles] = useState<any[]>([]);

  const handleFileSelect = (e: any) => {
    const selectedFiles = Array.from(e.target.files);
    const mapped = selectedFiles.map((file: any) => ({
      name: file.name,
      size: file.size,
      progress: 0,
      error: false,
    }));

    setFiles(mapped);
    setStep(2);

    mapped.forEach((file, idx) => {
      const interval = setInterval(() => {
        setFiles((prev) =>
          prev.map((f, i) =>
            i === idx
              ? {
                  ...f,
                  progress: f.progress < 100 ? f.progress + 10 : 100,
                  error: file.name.includes("error"),
                }
              : f
          )
        );
      }, 300);

      setTimeout(() => clearInterval(interval), 3500);
    });

    setTimeout(() => setStep(3), 3800);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm z-50">
      <div className="w-[460px] bg-white rounded-xl p-6 shadow-xl relative">
        <button
          className="absolute top-4 right-4 text-gray-500"
          onClick={() => setOpen(false)}
        >
          <X size={20} />
        </button>

        {/* STEP 1 */}
        {step === 1 && (
          <div className="text-center">
            <h2 className="text-[18px] font-semibold mb-3">
              Upload and Process Files
            </h2>
            <p className="text-gray-500 text-sm mb-4">
              This file helps us analyze your results.
            </p>

            <div
              className="border border-dashed border-gray-300 bg-gray-50 p-8 rounded-lg cursor-pointer"
              onClick={() => fileInput.current?.click()}
            >
              <Upload className="mx-auto mb-3 text-blue-500" size={32} />
              <p className="font-medium">Choose File or Drag & Drop</p>
              <p className="text-xs text-gray-500 mt-1">
                Supports: .csv, .xlsx
              </p>

              <input
                type="file"
                multiple
                ref={fileInput}
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div>
            <h3 className="text-lg font-semibold mb-4">Processing Files</h3>

            <div className="space-y-3">
              {files.map((file, index) => (
                <div
                  key={index}
                  className="border p-3 rounded-lg bg-gray-50 flex items-start justify-between"
                >
                  <div>
                    <p className="font-medium">{file.name}</p>

                    <div className="w-full bg-gray-300 rounded-full h-2 mt-2">
                      <div
                        className={`h-2 rounded-full ${
                          file.error ? "bg-red-500" : "bg-green-500"
                        }`}
                        style={{ width: `${file.progress}%` }}
                      ></div>
                    </div>

                    <p
                      className={`text-sm mt-1 ${
                        file.error ? "text-red-600" : "text-green-600"
                      }`}
                    >
                      {file.error
                        ? "File failed. Try again"
                        : `${file.progress}% Uploaded`}
                    </p>
                  </div>

                  {file.error ? (
                    <XCircle className="text-red-600" />
                  ) : (
                    <CheckCircle className="text-green-600" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="text-center">
            <CheckCircle size={48} className="text-green-600 mx-auto mb-3" />
            <h2 className="text-xl font-semibold mb-2">Upload Completed</h2>
            <p className="text-gray-500 mb-6">
              All files processed successfully.
            </p>

            <button
              onClick={() => setOpen(false)}
              className="bg-blue-600 text-white px-6 py-2 rounded-md"
            >
              Continue
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default UploadPopup;

