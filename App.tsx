import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import HealthForm from './components/HealthForm';
import HealthTable from './components/HealthTable';
import HealthAnalysis from './components/HealthAnalysis';
import { checkHealthAlerts, sendNotifications, AlertConfig } from './services/notificationService';
import { initFirebaseConnection } from './services/firebase';
import { Bell, MessageCircle, Settings, X, Zap } from 'lucide-react';

export interface Reading {
  id: string;
  heartRate: number;
  systolic: number;
  diastolic: number;
  spO2: number;
  timestamp: string;
}

const App: React.FC = () => {
  const [readings, setReadings] = useState<Reading[]>([]);
  const [loading, setLoading] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  
  // Notification Config
  const [alertConfig, setAlertConfig] = useState<AlertConfig>(() => {
    const saved = localStorage.getItem('health_alert_config');
    return saved ? JSON.parse(saved) : { whatsapp: '+1234567890' };
  });

  const [activeAlerts, setActiveAlerts] = useState<{ id: string; message: string; type?: 'alert' | 'info' | 'success' }[]>([]);

  useEffect(() => {
    initFirebaseConnection((msg) => {
      const type = msg.includes('Error') ? 'alert' : 'success';
      const id = Math.random().toString(36).substr(2, 5);
      setActiveAlerts(prev => [...prev, { id, message: msg, type }]);
      
      // Auto-remove info toast after 5s
      if (type !== 'alert') {
        setTimeout(() => {
          setActiveAlerts(prev => prev.filter(a => a.id !== id));
        }, 5000);
      }
    });
  }, []);

  useEffect(() => {
    localStorage.setItem('health_alert_config', JSON.stringify(alertConfig));
  }, [alertConfig]);

  useEffect(() => {
    setLoading(true);
    try {
      // Load from local storage or use dummy data
      const saved = localStorage.getItem('health_readings');
      if (saved) {
        setReadings(JSON.parse(saved));
      } else {
        // Initial dummy data
        const dummyData: Reading[] = [
          {
            id: '1',
            heartRate: 72,
            systolic: 120,
            diastolic: 80,
            spO2: 98,
            timestamp: new Date().toISOString(),
          }
        ];
        setReadings(dummyData);
        localStorage.setItem('health_readings', JSON.stringify(dummyData));
      }
    } catch (error) {
      console.error("Failed to access local storage:", error);
      // Fallback to empty state if localStorage is blocked
      setReadings([]);
    }
    setLoading(false);
  }, []);

  const handleAddReading = async (newReading: Omit<Reading, 'id' | 'timestamp'>) => {
    const reading: Reading = {
      ...newReading,
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toISOString(),
    };
    
    // Check for alerts
    const alerts = checkHealthAlerts(reading);
    if (alerts.length > 0) {
      const alertId = Math.random().toString(36).substr(2, 5);
      setActiveAlerts(prev => [...prev, { id: alertId, message: alerts[0] }]);
      
      // Auto-remove alert toast after 10s
      setTimeout(() => {
        setActiveAlerts(prev => prev.filter(a => a.id !== alertId));
      }, 10000);

      // Trigger multi-channel notifications
      await sendNotifications(alerts, alertConfig, reading);
    }

    const updated = [reading, ...readings];
    setReadings(updated);
    try {
      localStorage.setItem('health_readings', JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to save to local storage:", e);
    }
  };

  const handleClearReadings = () => {
    setReadings([]);
    localStorage.removeItem('health_readings');
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      <Navbar />
      
      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-100 flex items-center justify-center p-6 sm:p-0">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl p-8 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center mb-6">
              <div className="flex items-center gap-2 text-emerald-600">
                <Settings className="w-5 h-5" />
                <h3 className="text-xl font-black italic">Alert Config</h3>
              </div>
              <button 
                onClick={() => setShowSettings(false)}
                className="p-2 hover:bg-slate-100 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-6">
              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 mb-2 block tracking-widest flex items-center gap-2">
                  <MessageCircle className="w-3 h-3" /> WhatsApp Phone
                </label>
                <input 
                  type="text"
                  value={alertConfig.whatsapp}
                  onChange={(e) => setAlertConfig({ ...alertConfig, whatsapp: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  placeholder="+1234567890"
                />
              </div>

              <div className="bg-amber-50 rounded-2xl p-4 border border-amber-100 border-dashed">
                <p className="text-[10px] text-amber-700 font-bold leading-relaxed">
                  Notifications are triggered when:<br/>
                  • BP &lt; 90/60 or &gt; 140/90<br/>
                  • HR &lt; 60 or &gt; 100
                </p>
              </div>

              <button 
                onClick={() => setShowSettings(false)}
                className="w-full bg-emerald-600 text-white font-black py-4 rounded-2xl hover:bg-emerald-700 shadow-xl shadow-emerald-100 transition-all border-b-4 border-emerald-800"
              >
                Save Channels
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Alert Toasts */}
      <div className="fixed bottom-6 right-6 z-200 flex flex-col gap-3 max-w-sm w-full lg:w-96">
        {activeAlerts.map(alert => (
          <div 
            key={alert.id}
            className={`group relative p-5 rounded-3xl shadow-2xl border-b-4 transition-all animate-in slide-in-from-right-full duration-500 ${
              alert.type === 'success' 
                ? 'bg-emerald-600 border-emerald-800 shadow-emerald-100 text-white' 
                : alert.type === 'alert'
                  ? 'bg-rose-600 border-rose-800 shadow-rose-200 text-white'
                  : 'bg-slate-800 border-slate-950 shadow-slate-200 text-white'
            }`}
          >
            <div className="flex items-start gap-4">
              <div className="bg-white/20 p-2 rounded-xl">
                {alert.type === 'success' ? <Zap className="w-5 h-5" /> : <Bell className="w-5 h-5 animate-bounce" />}
              </div>
              <div className="grow">
                <p className="text-[10px] font-black uppercase tracking-widest mb-1 opacity-70">
                  {alert.type === 'success' ? 'System Status' : 'Critical Alert'}
                </p>
                <p className="text-sm font-bold leading-tight">{alert.message}</p>
                {alert.type === 'alert' && (
                  <p className="text-[9px] font-medium mt-2 opacity-60">Notification sent to {alertConfig.whatsapp}</p>
                )}
              </div>
              <button 
                onClick={() => setActiveAlerts(prev => prev.filter(a => a.id !== alert.id))}
                className="opacity-40 hover:opacity-100 transition-opacity"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <main className="max-w-7xl mx-auto p-6 lg:p-10 space-y-10">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <h2 className="text-4xl font-black text-slate-900 tracking-tight">Health Core</h2>
            <p className="text-slate-500 font-medium">
              Real-time biometric monitoring and AI-powered diagnostic insights.
            </p>
          </div>
          <button 
            onClick={() => setShowSettings(true)}
            className="flex items-center gap-2 text-slate-400 hover:text-emerald-600 font-black text-[12px] uppercase tracking-widest bg-white border border-slate-200 px-6 py-3 rounded-2xl transition-all"
          >
            <Settings className="w-4 h-4" />
            Alert Channels
          </button>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left Column: Form and Analysis */}
          <div className="lg:col-span-4 space-y-10">
            <HealthForm onSync={handleAddReading} />
            <HealthAnalysis latestReading={readings[0] || null} />
          </div>

          {/* Right Column: Table */}
          <div className="lg:col-span-8">
            {loading ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-20 flex flex-col items-center justify-center gap-4">
                <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-slate-400 font-bold uppercase text-xs tracking-widest">Loading Records...</p>
              </div>
            ) : (
              <HealthTable readings={readings} onClear={handleClearReadings} />
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;
