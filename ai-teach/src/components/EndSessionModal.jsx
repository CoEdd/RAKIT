import { X, QrCode, ExternalLink, CheckCircle } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

export const EndSessionModal = ({
  isOpen,
  onClose,
  onConfirm,
  onContinue,
  sessionData,
  qrCodeUrl,
  appointmentUrl,
}) => {
  const [isCompleting, setIsCompleting] = useState(false);
  const [showQR, setShowQR] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setShowQR(false);
      setIsCompleting(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    setIsCompleting(true);
    await onConfirm();
    setShowQR(true);
    setIsCompleting(false);
  };

  // If QR code is ready, show completion screen
  if (showQR && qrCodeUrl) {
    return (
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-lg">
        <div className="bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 rounded-2xl shadow-2xl p-2 max-w-md w-full mx-4 border border-gray-700">
          {/* Success Header */}
          <div className="text-center mb-6">
            <div className="mx-auto w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mb-4">
              <CheckCircle className="w-10 h-10 text-green-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">
              Session Complete
            </h2>
            <p className="text-gray-400 text-sm">
              Thank you for using RAKIT. Your consultation is complete.
            </p>
          </div>

          {/* QR Code */}
          <div className="bg-white rounded-xl p-6 mb-6 flex flex-col items-center">
            <div className="mb-3 flex items-center gap-2 text-gray-700">
              <QrCode className="w-5 h-5" />
              <span className="font-semibold">Scan to Book Appointment</span>
            </div>
            <Image
              src={qrCodeUrl}
              alt="Appointment QR Code"
              width={256}
              height={256}
              unoptimized
              className="w-64 h-64 rounded-lg shadow-md"
            />
            <p className="text-xs text-gray-500 mt-3 text-center">
              Scan with your phone camera to schedule a follow-up appointment
            </p>
          </div>

          {/* Appointment Link */}
          {appointmentUrl && (
            <a
              href={appointmentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors mb-4 text-sm font-medium"
            >
              <ExternalLink className="w-4 h-4" />
              Open Booking Page
            </a>
          )}

          {appointmentUrl && (
            <div className="mt-2 mb-6 text-xs text-gray-500 break-all text-center">
              {appointmentUrl}
            </div>
          )}

          {/* Session Summary */}
          {sessionData && (
            <div className="bg-gray-800/50 rounded-lg p-4 mb-6 border border-gray-700">
              <h3 className="text-sm font-semibold text-gray-300 mb-3">
                Consultation Summary
              </h3>
              <div className="space-y-2 text-xs text-gray-400">
                {sessionData.medicalSummary && (
                  <div>
                    <span className="text-gray-500 font-medium">
                      Medical History:
                    </span>
                    <p className="text-gray-300 mt-1">
                      {sessionData.medicalSummary.substring(0, 100)}...
                    </p>
                  </div>
                )}
                {sessionData.symptomSummary && (
                  <div>
                    <span className="text-gray-500 font-medium">
                      Current Symptoms:
                    </span>
                    <p className="text-gray-300 mt-1">
                      {sessionData.symptomSummary.substring(0, 100)}...
                    </p>
                  </div>
                )}
                {sessionData.knowledgeSummary &&
                  sessionData.knowledgeSummary.length > 0 && (
                    <div>
                      <span className="text-gray-500 font-medium">
                        Key Takeaways:
                      </span>
                      <ul className="list-disc list-inside mt-1 space-y-1">
                        {sessionData.knowledgeSummary.map((item, idx) => (
                          <li key={idx} className="text-gray-300">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
              </div>
            </div>
          )}

          {/* Close Button */}
          <button
            onClick={onClose}
            className="w-full py-3 px-4 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors text-sm font-medium"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  // Confirmation dialog before completing session
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-lg">
      <div className="bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 rounded-2xl shadow-2xl p-8 max-w-md w-full mx-4 border border-gray-700">
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-white mb-2">
              End Session?
            </h2>
            <p className="text-gray-400 text-sm">
              Your consultation summary will be saved and you can book an
              appointment.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors p-1"
            disabled={isCompleting}
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Info Box */}
        <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4 mb-6">
          <div className="flex items-start gap-3">
            <QrCode className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-blue-200">
              <p className="font-medium mb-1">What happens next:</p>
              <ul className="space-y-1 text-blue-300/80 text-xs">
                <li>• Your consultation will be saved securely</li>
                <li>• You will receive a QR code for appointment booking</li>
                <li>• You can review your session summary</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3">
          <button
            onClick={onContinue}
            className="flex-1 py-3 px-4 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors text-sm font-medium"
            disabled={isCompleting}
          >
            Continue Session
          </button>
          <button
            onClick={handleConfirm}
            className="flex-1 py-3 px-4 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-lg transition-all text-sm font-medium shadow-lg shadow-blue-500/30 disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={isCompleting}
          >
            {isCompleting ? (
              <span className="flex items-center justify-center gap-2">
                <svg
                  className="animate-spin h-4 w-4"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                Completing...
              </span>
            ) : (
              "End & Book Appointment"
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
