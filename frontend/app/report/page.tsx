"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from 'next/navigation';

interface Session {
  sessionId: string;
  _id: string;
  chatLog: Array<{ role: string; message: string }>;
  vitals: {
    height_cm?: number;
    weight_kg?: number;
    systolic_bp?: number;
    diastolic_bp?: number;
    heart_rate?: number;
    spo2?: number;
  };
  aiSummary?: string;
  notes?: string;
  patientId?: {
    name: string;
    email: string;
    gender?: string;
    age?: number;
  };
}

interface FormData {
  name: string;
  email: string;
}

export default function ReportPage() {
  const searchParams = useSearchParams();
  const [sessionData, setSessionData] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState<FormData>({
    name: '',
    email: ''
  });

  useEffect(() => {
    const sessionId = searchParams.get("session");

    if (!sessionId) {
      setError("Missing session ID in URL");
      setLoading(false);
      return;
    }

    async function fetchSession() {
      try {
        const res = await fetch(`http://localhost:4000/api/session/${sessionId}`);
        if (!res.ok) throw new Error(`Session not found or server error`);
        const data = await res.json();
        setSessionData(data);
        
        // Pre-fill form if patient data available
        if (data.patientId) {
          setFormData({
            name: data.patientId.name || '',
            email: data.patientId.email || ''
          });
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchSession();
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sessionId = searchParams.get("session");
    if (!sessionId) return;

    try {
      const response = await fetch('http://localhost:4000/api/report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
          ...formData
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to save report');
      }

      const data = await response.json();
      alert(`Report generated successfully!\n\nReport ID: ${data.report.id}\nSummary: ${data.report.session.summary || 'No summary available'}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save report');
    }
  };

  // Helper functions for color-coding metrics
  const getBMIColor = (bmi: number) => {
    if (bmi < 18.5) return 'text-blue-600'; // Underweight
    if (bmi < 25) return 'text-green-600'; // Normal
    if (bmi < 30) return 'text-yellow-600'; // Overweight
    return 'text-red-600'; // Obese
  };

  const getBMILabel = (bmi: number) => {
    if (bmi < 18.5) return 'Underweight';
    if (bmi < 25) return 'Normal';
    if (bmi < 30) return 'Overweight';
    return 'Obese';
  };

  const getBPColor = (systolic: number, diastolic: number) => {
    if (systolic >= 140 || diastolic >= 90) return 'text-red-600'; // High
    if (systolic >= 130 || diastolic >= 80) return 'text-orange-600'; // Elevated
    if (systolic >= 120 && diastolic < 80) return 'text-yellow-600'; // Elevated systolic
    return 'text-green-600'; // Normal
  };

  const getHeartRateColor = (hr: number) => {
    if (hr < 60) return 'text-blue-600'; // Low
    if (hr <= 100) return 'text-green-600'; // Normal
    return 'text-red-600'; // High
  };

  const getSpO2Color = (spo2: number) => {
    if (spo2 < 90) return 'text-red-600'; // Critical
    if (spo2 < 95) return 'text-yellow-600'; // Warning
    return 'text-green-600'; // Normal
  };

  // Risk level helpers
  const getRiskLevelData = (riskLevel: string) => {
    const level = riskLevel.toLowerCase();
    if (level.includes('low')) {
      return {
        color: 'bg-gradient-to-r from-green-500 to-green-600',
        icon: '✓',
        textColor: 'text-green-700',
        bgLight: 'bg-green-50',
        borderColor: 'border-green-300'
      };
    } else if (level.includes('intermediate') || level.includes('medium')) {
      return {
        color: 'bg-gradient-to-r from-yellow-500 to-yellow-600',
        icon: '⚠',
        textColor: 'text-yellow-700',
        bgLight: 'bg-yellow-50',
        borderColor: 'border-yellow-300'
      };
    } else {
      return {
        color: 'bg-gradient-to-r from-red-500 to-red-600',
        icon: '!',
        textColor: 'text-red-700',
        bgLight: 'bg-red-50',
        borderColor: 'border-red-300'
      };
    }
  };

  const getConsultationData = (consultation: string) => {
    const consult = consultation.toLowerCase();
    if (consult.includes('not needed') || consult.includes('not required')) {
      return {
        color: 'bg-gradient-to-r from-green-500 to-green-600',
        icon: '✓',
        textColor: 'text-green-700'
      };
    } else if (consult.includes('recommended')) {
      return {
        color: 'bg-gradient-to-r from-yellow-500 to-yellow-600',
        icon: '📋',
        textColor: 'text-yellow-700'
      };
    } else {
      return {
        color: 'bg-gradient-to-r from-red-500 to-red-600',
        icon: '🚨',
        textColor: 'text-red-700'
      };
    }
  };

  // Calculate BMI if height and weight available
  const calculateBMI = () => {
    if (sessionData?.vitals?.height_cm && sessionData?.vitals?.weight_kg) {
      const heightInMeters = sessionData.vitals.height_cm / 100;
      return (sessionData.vitals.weight_kg / (heightInMeters * heightInMeters)).toFixed(1);
    }
    return null;
  };

  if (loading) return <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center"><div className="text-lg text-gray-700">Loading session data...</div></div>;
  if (error) return <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center"><div className="text-lg text-red-600">Error: {error}</div></div>;
  if (!sessionData) return <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center"><div className="text-lg text-gray-700">Session not found</div></div>;

  const bmi = calculateBMI();

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center py-8">
      <div className="w-full max-w-[1200px] bg-white rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#2E86C1] to-[#1B4F72] text-white px-8 py-8 shadow-lg">
          <h1 className="text-5xl font-bold text-center tracking-tight">Medical Consultation Report</h1>
          <p className="text-center text-blue-100 mt-2 text-lg">Comprehensive Health Assessment</p>
          <p className="text-right text-blue-100 mt-2 text-sm">Session ID: <span className="font-mono">{sessionData._id}</span></p>
        </div>
        
        {/* Content */}
        <div className="p-8">
          {/* AI Summary - Risk Level Banner at Top */}
          {sessionData.aiSummary && (
            <>
              {(() => {
                // Parse the AI summary to extract risk level, consultation, and summary
                const lines = sessionData.aiSummary.split('\n');
                let riskLevel = '';
                let doctorConsultation = '';
                let summary = '';
                let inSummary = false;

                lines.forEach(line => {
                  if (line.includes('Risk Level:')) {
                    riskLevel = line.replace('Risk Level:', '').trim();
                  } else if (line.includes('Doctor Consultation:')) {
                    doctorConsultation = line.replace('Doctor Consultation:', '').trim();
                  } else if (line.includes('Summary:')) {
                    inSummary = true;
                  } else if (inSummary && line.trim() !== '---' && line.trim() !== '') {
                    summary += line + '\n';
                  }
                });

                const riskData = getRiskLevelData(riskLevel);
                const consultData = getConsultationData(doctorConsultation);

                return (
                  <>
                    {/* Risk Level & Consultation - Prominent Badges */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                      {/* Risk Level Badge */}
                      {riskLevel && (
                        <div className={`${riskData.bgLight} ${riskData.borderColor} border-2 rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all duration-300`}>
                          <div className="flex items-center gap-4">
                            <div className={`${riskData.color} w-16 h-16 rounded-full flex items-center justify-center text-white text-3xl font-bold shadow-md`}>
                              {riskData.icon}
                            </div>
                            <div>
                              <p className="text-gray-600 text-sm font-medium uppercase tracking-wide">Risk Assessment</p>
                              <p className={`${riskData.textColor} text-3xl font-bold mt-1`}>{riskLevel}</p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Doctor Consultation Badge */}
                      {doctorConsultation && (
                        <div className={`${consultData.textColor === 'text-green-700' ? 'bg-green-50 border-green-300' : consultData.textColor === 'text-yellow-700' ? 'bg-yellow-50 border-yellow-300' : 'bg-red-50 border-red-300'} border-2 rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all duration-300`}>
                          <div className="flex items-center gap-4">
                            <div className={`${consultData.color} w-16 h-16 rounded-full flex items-center justify-center text-white text-3xl font-bold shadow-md`}>
                              {consultData.icon}
                            </div>
                            <div>
                              <p className="text-gray-600 text-sm font-medium uppercase tracking-wide">Doctor Visit</p>
                              <p className={`${consultData.textColor} text-3xl font-bold mt-1`}>{doctorConsultation}</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </>
          )}

          {/* Session Details */}
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-1 h-8 bg-gradient-to-b from-[#2E86C1] to-[#1B4F72] rounded-full"></div>
              <h2 className="text-3xl font-bold bg-gradient-to-r from-[#2E86C1] to-[#1B4F72] bg-clip-text text-transparent">Vital Signs</h2>
            </div>
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl p-8 border border-blue-200 shadow-lg">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                {sessionData.vitals && (
                  <>
                    {sessionData.vitals.height_cm && (
                      <div className="bg-white rounded-xl p-4 shadow-md hover:shadow-lg transition-all duration-300 group relative">
                        <p className="text-base text-gray-600 font-medium mb-2">Height</p>
                        <p className="text-[#1B2631] font-bold text-2xl">{sessionData.vitals.height_cm} <span className="text-sm text-gray-500">cm</span></p>
                        {/* Tooltip */}
                        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10">
                          Body height measurement
                        </div>
                      </div>
                    )}
                    {sessionData.vitals.weight_kg && (
                      <div className="bg-white rounded-xl p-4 shadow-md hover:shadow-lg transition-all duration-300 group relative">
                        <p className="text-base text-gray-600 font-medium mb-2">Weight</p>
                        <p className="text-[#1B2631] font-bold text-2xl">{sessionData.vitals.weight_kg} <span className="text-sm text-gray-500">kg</span></p>
                        {/* Tooltip */}
                        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10">
                          Body weight measurement
                        </div>
                      </div>
                    )}
                    {bmi && (
                      <div className="bg-white rounded-xl p-4 shadow-md hover:shadow-lg transition-all duration-300 group relative">
                        <p className="text-base text-gray-600 font-medium mb-2">BMI</p>
                        <p className={`font-bold text-2xl ${getBMIColor(parseFloat(bmi))}`}>
                          {bmi}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">{getBMILabel(parseFloat(bmi))}</p>
                        {/* Tooltip */}
                        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10">
                          Normal: 18.5-24.9 | Overweight: 25-29.9 | Obese: ≥30
                        </div>
                      </div>
                    )}
                    {sessionData.vitals.systolic_bp && sessionData.vitals.diastolic_bp && (
                      <div className="bg-white rounded-xl p-4 shadow-md hover:shadow-lg transition-all duration-300 group relative">
                        <p className="text-base text-gray-600 font-medium mb-2">Blood Pressure</p>
                        <p className={`font-bold text-2xl ${getBPColor(sessionData.vitals.systolic_bp, sessionData.vitals.diastolic_bp)}`}>
                          {sessionData.vitals.systolic_bp}/{sessionData.vitals.diastolic_bp}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">mmHg</p>
                        {/* Tooltip */}
                        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10">
                          Normal: &lt;120/80 | Elevated: 120-129/&lt;80 | High: ≥130/80
                        </div>
                      </div>
                    )}
                    {sessionData.vitals.heart_rate && (
                      <div className="bg-white rounded-xl p-4 shadow-md hover:shadow-lg transition-all duration-300 group relative">
                        <p className="text-base text-gray-600 font-medium mb-2">Heart Rate</p>
                        <p className={`font-bold text-2xl ${getHeartRateColor(sessionData.vitals.heart_rate)}`}>
                          {sessionData.vitals.heart_rate}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">bpm</p>
                        {/* Tooltip */}
                        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10">
                          Normal: 60-100 bpm | Low: &lt;60 | High: &gt;100
                        </div>
                      </div>
                    )}
                    {sessionData.vitals.spo2 && (
                      <div className="bg-white rounded-xl p-4 shadow-md hover:shadow-lg transition-all duration-300 group relative">
                        <p className="text-base text-gray-600 font-medium mb-2">SpO2</p>
                        <p className={`font-bold text-2xl ${getSpO2Color(sessionData.vitals.spo2)}`}>
                          {sessionData.vitals.spo2}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">%</p>
                        {/* Tooltip */}
                        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10">
                          Normal: ≥95% | Warning: 90-94% | Critical: &lt;90%
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* AI Summary */}
          {sessionData.aiSummary && (
            <div className="mb-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-1 h-8 bg-gradient-to-b from-[#2E86C1] to-[#1B4F72] rounded-full"></div>
                <h2 className="text-3xl font-bold bg-gradient-to-r from-[#2E86C1] to-[#1B4F72] bg-clip-text text-transparent">Clinical Assessment</h2>
              </div>
              
              {(() => {
                // Parse the AI summary to extract risk level, consultation, and summary
                const lines = sessionData.aiSummary.split('\n');
                let summary = '';
                let inSummary = false;

                lines.forEach(line => {
                  if (line.includes('Summary:')) {
                    inSummary = true;
                  } else if (inSummary && line.trim() !== '---' && line.trim() !== '') {
                    summary += line + '\n';
                  }
                });

                return (
                  <>
                    {/* Summary Text */}
                    {summary && (
                      <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl p-8 border border-blue-200 shadow-lg">
                        <div className="bg-white rounded-xl p-6 shadow-md">
                          <p className="text-[#1B2631] leading-relaxed text-lg">{summary.trim()}</p>
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {/* Notes */}
          {sessionData.notes && (
            <div className="mb-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-1 h-8 bg-gradient-to-b from-[#2E86C1] to-[#1B4F72] rounded-full"></div>
                <h2 className="text-3xl font-bold bg-gradient-to-r from-[#2E86C1] to-[#1B4F72] bg-clip-text text-transparent">Additional Notes</h2>
              </div>
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl p-8 border border-blue-200 shadow-lg">
                <div className="bg-white rounded-xl p-6 shadow-md">
                  <p className="text-[#1B2631] leading-relaxed text-lg">{sessionData.notes}</p>
                </div>
              </div>
            </div>
          )}

          {/* Report Form - Moved to bottom */}
          <form onSubmit={handleSubmit} className="mb-0">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-1 h-8 bg-gradient-to-b from-[#2E86C1] to-[#1B4F72] rounded-full"></div>
              <h2 className="text-3xl font-bold bg-gradient-to-r from-[#2E86C1] to-[#1B4F72] bg-clip-text text-transparent">Generate Report</h2>
            </div>
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl p-8 border border-blue-200 shadow-lg">
              <div className="space-y-6">
                <div>
                  <label className="block text-lg font-semibold text-[#1B2631] mb-3">Patient Name</label>
                  <input
                    type="text"
                    required
                    className="w-full px-5 py-4 border-2 border-blue-200 rounded-xl focus:ring-2 focus:ring-[#2E86C1] focus:border-[#2E86C1] bg-white text-lg text-black transition-all duration-200 shadow-sm"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Enter patient name"
                  />
                </div>
                <div>
                  <label className="block text-lg font-semibold text-[#1B2631] mb-3">Email Address</label>
                  <input
                    type="email"
                    required
                    className="w-full px-5 py-4 border-2 border-blue-200 rounded-xl focus:ring-2 focus:ring-[#2E86C1] focus:border-[#2E86C1] bg-white text-lg text-black transition-all duration-200 shadow-sm"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="Enter email address"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-gradient-to-r from-[#2E86C1] to-[#1B4F72] text-white py-4 px-8 rounded-xl hover:shadow-xl transition-all duration-300 font-bold text-lg transform hover:scale-[1.02] active:scale-[0.98]"
                >
                  📧 Generate & Send Report
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
