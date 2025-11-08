"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';

interface Patient {
  _id: string;
  name: string;
  email: string;
  createdAt: string;
}

export default function Home() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [totalSessions, setTotalSessions] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showIntro, setShowIntro] = useState(true);
  const [currentCard, setCurrentCard] = useState(0);

  const introCards = [
    {
      title: "Welcome to RAKIT",
      description: "Your comprehensive patient management system",
      icon: "🏥"
    },
    {
      title: "AI-Powered Insights",
      description: "Automated health summaries using advanced AI technology",
      icon: "🤖"
    },
    {
      title: "Patient-Centered Care",
      description: "Track patient health trends and generate detailed reports",
      icon: "❤️"
    }
  ];

  useEffect(() => {
    // Intro card animation
    if (showIntro) {
      const interval = setInterval(() => {
        setCurrentCard((prev) => {
          if (prev < introCards.length - 1) {
            return prev + 1;
          } else {
            clearInterval(interval);
            setTimeout(() => setShowIntro(false), 2000);
            return prev;
          }
        });
      }, 2000);

      return () => clearInterval(interval);
    }
  }, [showIntro, introCards.length]);

  useEffect(() => {
    async function fetchData() {
      try {
        // Fetch patients
        const patientsRes = await fetch('http://localhost:4000/api/patient');
        if (!patientsRes.ok) throw new Error('Failed to fetch patients');
        const patientsData = await patientsRes.json();
        setPatients(patientsData);

        // Fetch all sessions to count total
        const sessionsRes = await fetch('http://localhost:4000/api/session');
        if (!sessionsRes.ok) throw new Error('Failed to fetch sessions');
        const sessionsData = await sessionsRes.json();
        setTotalSessions(sessionsData.length);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load data');
      } finally {
        setLoading(false);
      }
    }

    if (!showIntro) {
      fetchData();
    }
  }, [showIntro]);

  // Intro animation screen
  if (showIntro) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-blue-100 to-blue-200 flex items-center justify-center">
        <div className="text-center">
          {introCards.map((card, index) => (
            <div
              key={index}
              className={`transition-all duration-1000 ${
                currentCard === index
                  ? 'opacity-100 scale-100'
                  : 'opacity-0 scale-75 absolute'
              }`}
            >
              <div className="bg-white rounded-2xl shadow-2xl p-16 max-w-2xl">
                <div className="text-8xl mb-8 animate-bounce">{card.icon}</div>
                <h1 className="text-5xl font-bold text-[#2E86C1] mb-6">
                  {card.title}
                </h1>
                <p className="text-2xl text-gray-600">{card.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (loading) return <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center"><div className="text-lg text-gray-700">Loading dashboard...</div></div>;
  if (error) return <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center"><div className="text-lg text-red-600">Error: {error}</div></div>;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center py-12 px-4">
      <div className="max-w-7xl w-full">
        {/* Logo and Header */}
        <div className="text-center mb-12">
          <div className="flex justify-center mb-6">
            <Image 
              src="/rakit-logo2.png" 
              alt="RAKIT Logo" 
              width={450} 
              height={450}
              className="drop-shadow-lg"
            />
          </div>
          <h1 className="text-5xl font-bold text-[#2E86C1] mb-3">Medical System</h1>
          <p className="text-xl text-gray-600">AI-Powered Patient Care Management</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16 max-w-4xl mx-auto">
          <div className="bg-white rounded-2xl shadow-xl p-8 border-t-4 border-[#2E86C1] hover:shadow-2xl transition-shadow">
              <div className="text-center">
                <p className="text-gray-600 text-lg font-medium mb-2">Total Patients Served</p>
                <p className="text-6xl font-bold text-[#2E86C1] mb-2">{patients.length}</p>
                <div className="text-5xl">👥</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-xl p-8 border-t-4 border-[#2E86C1] hover:shadow-2xl transition-shadow">
              <div className="text-center">
                <p className="text-gray-600 text-lg font-medium mb-2">Total Sessions Completed</p>
                <p className="text-6xl font-bold text-[#2E86C1] mb-2">{totalSessions}</p>
                <div className="text-5xl">📋</div>
            </div>
          </div>
        </div>

        {/* Patient Directory */}
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <div className="bg-[#2E86C1] text-white rounded-xl px-8 py-6 shadow-lg mb-8">
            <h2 className="text-3xl font-bold text-center">Patient Directory</h2>
            <p className="text-center text-blue-100 mt-2">Browse and manage patient records</p>
          </div>
          
          <div className="grid gap-6">
            {patients.map(patient => (
              <div key={patient._id} className="bg-gradient-to-r from-blue-50 to-blue-100 rounded-xl p-6 border border-blue-200 hover:shadow-lg transition-all duration-300">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-4">
                    {/* Avatar */}
                    <div className="w-16 h-16 rounded-full bg-[#2E86C1] flex items-center justify-center text-white text-2xl font-bold shadow-lg">
                      {patient.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-[#1B2631]">{patient.name}</h3>
                      <p className="text-gray-600 mt-1">{patient.email}</p>
                      <p className="text-sm text-gray-500 mt-2">
                        📅 Registered: {new Date(patient.createdAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </p>
                    </div>
                  </div>
                  <div>
                    <Link 
                      href={`/history?patientId=${patient._id}`}
                      className="bg-[#2E86C1] text-white px-6 py-3 rounded-lg hover:bg-[#2874A6] transition-colors inline-flex items-center gap-2 shadow-md hover:shadow-lg"
                    >
                      <span>View History</span>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
