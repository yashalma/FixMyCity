import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  MapPin, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  ChevronRight, 
  Plus, 
  User, 
  Home as HomeIcon, 
  Search, 
  Settings, 
  BarChart3, 
  ArrowLeft,
  Camera,
  MessageSquare,
  ThumbsUp,
  Share2,
  Filter,
  MoreVertical,
  LogOut,
  Loader2,
  Map as MapIcon,
  Tag,
  AtSign,
  ShieldCheck,
  Bell,
  Trophy,
  PieChart,
  Trash2
} from 'lucide-react';
import axios from 'axios';
import { GoogleMap, useJsApiLoader, Marker, Autocomplete } from '@react-google-maps/api';
import { DateTime } from 'luxon';

// --- Constants ---

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
const API_HOST = import.meta.env.VITE_API_HOST || 'http://localhost:3001';
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

// --- Types ---

type Screen = 'home' | 'explore' | 'dashboard' | 'report' | 'details' | 'admin' | 'auth' | 'adminAuth';

interface Issue {
  id: number;
  title: string;
  description: string;
  status: 'pending' | 'in-progress' | 'resolved';
  location: string;
  address?: string;
  latitude: number;
  longitude: number;
  category: string;
  created_at: string;
  upvotes: number;
  image_url?: string;
  tags?: string;
}

interface Authority {
  id: number;
  name: string;
}

interface User {
  email: string;
  role: 'user' | 'admin';
}

// --- Components ---

const StatusBadge = ({ status }: { status: Issue['status'] }) => {
  const styles = {
    pending: 'bg-amber-50 text-amber-700 border-amber-100',
    'in-progress': 'bg-blue-50 text-blue-700 border-blue-100',
    resolved: 'bg-emerald-50 text-emerald-700 border-emerald-100'
  };

  const icons = {
    pending: <Clock className="w-3 h-3" />,
    'in-progress': <AlertCircle className="w-3 h-3" />,
    resolved: <CheckCircle2 className="w-3 h-3" />
  };

  return (
    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${styles[status]}`}>
      {icons[status]}
      <span className="capitalize">{status.replace('-', ' ')}</span>
    </div>
  );
};

// --- Transitions ---

const pageVariants = {
  initial: (direction: number) => ({
    x: direction > 0 ? '100%' : direction < 0 ? '-100%' : 0,
    y: direction === 2 ? '100%' : 0,
    opacity: 0
  }),
  animate: {
    x: 0,
    y: 0,
    opacity: 1,
    transition: {
      type: 'spring',
      stiffness: 300,
      damping: 30,
      opacity: { duration: 0.2 }
    }
  },
  exit: (direction: number) => ({
    x: direction > 0 ? '-100%' : direction < 0 ? '100%' : 0,
    y: direction === 2 ? '100%' : 0,
    opacity: 0,
    transition: {
      type: 'spring',
      stiffness: 300,
      damping: 30,
      opacity: { duration: 0.2 }
    }
  })
};

// --- Main App ---

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('home');
  const [direction, setDirection] = useState(0); 
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [issues, setIssues] = useState<Issue[]>([]);
  const [authorities, setAuthorities] = useState<Authority[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const { isLoaded } = useJsApiLoader({
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    libraries: ['places']
  });

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser && token) {
      setUser(JSON.parse(savedUser));
    }
    fetchIssues();
    fetchAuthorities();
  }, [token]);

  const fetchIssues = async () => {
    try {
      const res = await axios.get(`${API_URL}/issues`);
      setIssues(res.data);
    } catch (err) {
      console.error('Failed to fetch issues');
    }
  };

  const fetchAuthorities = async () => {
    try {
      const res = await axios.get(`${API_URL}/authorities`);
      setAuthorities(res.data);
    } catch (err) {
      console.error('Failed to fetch authorities');
    }
  };

  const navigate = (screen: Screen, dir: number = 1) => {
    if (['report', 'dashboard'].includes(screen) && !token) {
      setDirection(dir);
      setCurrentScreen('auth');
      return;
    }
    if (screen === 'admin' && user?.role !== 'admin') {
      setDirection(dir);
      setCurrentScreen('adminAuth');
      return;
    }
    setDirection(dir);
    setCurrentScreen(screen);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    navigate('home', -1);
  };

  const handleViewDetails = (issue: Issue) => {
    setSelectedIssue(issue);
    navigate('details', 1);
  };

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleUpvote = async (id: number) => {
    if (!token) {
      navigate('auth');
      return;
    }
    try {
      await axios.post(`${API_URL}/issues/${id}/upvote`, {}, { headers: { Authorization: `Bearer ${token}` } });
      fetchIssues();
    } catch (err) {
      showMessage('error', 'Failed to upvote');
    }
  };

  // --- Auth Wrapper ---

  const AuthWrapper = ({ isAdmin = false }) => {
    const [isLogin, setIsLogin] = useState(true);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoading(true);
      try {
        const endpoint = isAdmin
          ? '/auth/login/admin'
          : (isLogin ? '/auth/login' : '/auth/signup');
        const res = await axios.post(`${API_URL}${endpoint}`, { email, password });
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('user', JSON.stringify(res.data.user));
        setToken(res.data.token);
        setUser(res.data.user);
        showMessage('success', `Logged in as ${res.data.user.role}`);
        navigate(res.data.user.role === 'admin' ? 'admin' : 'home', 1);
      } catch (err: any) {
        showMessage('error', err.response?.data?.error || 'Authentication failed');
      } finally {
        setLoading(false);
      }
    };

    return (
      <div className="flex flex-col min-h-screen bg-white p-6 justify-center max-w-md mx-auto">
        <div className="mb-10 text-center">
          <div className="w-16 h-16 bg-black rounded-3xl mx-auto mb-6 flex items-center justify-center text-white">
            {isAdmin ? <ShieldCheck className="w-8 h-8" /> : <User className="w-8 h-8" />}
          </div>
          <h1 className="text-4xl font-bold mb-2">{isAdmin ? 'Admin Portal' : 'FixMyCity'}</h1>
          <p className="text-zinc-500">{isAdmin ? 'Secure access for authorized personnel.' : (isLogin ? 'Welcome back, citizen.' : 'Join your local community.')}</p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-bold uppercase tracking-wider text-zinc-400">Email Address</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input-field" placeholder="name@example.com" />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-bold uppercase tracking-wider text-zinc-400">Password</label>
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input-field" placeholder="••••••••" />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full py-4 text-lg flex items-center justify-center gap-2">
            {loading && <Loader2 className="w-5 h-5 animate-spin" />}
            {isLogin ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {!isAdmin && (
          <button onClick={() => setIsLogin(!isLogin)} className="mt-6 text-zinc-500 font-medium hover:text-black transition-colors">
            {isLogin ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
          </button>
        )}

        <button onClick={() => navigate('home', -1)} className="mt-8 flex items-center gap-2 text-zinc-400 hover:text-black mx-auto">
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </button>
      </div>
    );
  };

  // --- Screens ---

  const HomeScreen = () => (
    <div className="flex flex-col min-h-screen bg-white">
      <header className="px-6 pt-12 pb-6">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-4xl font-bold tracking-tight mb-2">FixMyCity</h1>
            <p className="text-zinc-500 text-lg">Make your neighborhood better, one report at a time.</p>
          </div>
          {token && (
            <button onClick={handleLogout} className="p-2 bg-zinc-100 rounded-full hover:bg-black hover:text-white transition-all">
              <LogOut className="w-5 h-5" />
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 px-6 space-y-8 max-w-7xl mx-auto w-full">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <button onClick={() => navigate('report', 2)} className="flex flex-col items-center justify-center p-6 card border border-zinc-100 hover:border-black transition-colors group">
            <div className="w-12 h-12 rounded-full bg-black text-white flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Plus className="w-6 h-6" />
            </div>
            <span className="font-semibold">Report Issue</span>
          </button>
          <button onClick={() => navigate('explore', 1)} className="flex flex-col items-center justify-center p-6 card border border-zinc-100 hover:border-black transition-colors group">
            <div className="w-12 h-12 rounded-full bg-zinc-100 text-black flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Search className="w-6 h-6" />
            </div>
            <span className="font-semibold">Explore</span>
          </button>
          <button onClick={() => navigate('dashboard', 1)} className="hidden md:flex flex-col items-center justify-center p-6 card border border-zinc-100 hover:border-black transition-colors group">
            <div className="w-12 h-12 rounded-full bg-zinc-100 text-black flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <User className="w-6 h-6" />
            </div>
            <span className="font-semibold">My Activity</span>
          </button>
          <button onClick={() => navigate('admin', 1)} className="hidden md:flex flex-col items-center justify-center p-6 card border border-zinc-100 hover:border-black transition-colors group">
            <div className="w-12 h-12 rounded-full bg-zinc-900 text-white flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <span className="font-semibold">Admin Panel</span>
          </button>
        </div>

        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold">Recent Activity</h2>
            <button onClick={() => navigate('explore', 1)} className="text-sm font-medium text-zinc-500 hover:text-black">View all</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {issues.slice(0, 4).map(issue => (
              <div key={issue.id} onClick={() => handleViewDetails(issue)} className="p-4 card border border-zinc-50 flex gap-4 cursor-pointer hover:shadow-md transition-shadow">
                {issue.image_url ? (
                  <img src={`${API_HOST}${issue.image_url}`} alt="" className="w-20 h-20 rounded-xl object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-20 h-20 rounded-xl bg-zinc-100 flex items-center justify-center text-zinc-300">
                    <Camera className="w-8 h-8" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-semibold truncate">{issue.title}</h3>
                    <StatusBadge status={issue.status} />
                  </div>
                  <p className="text-sm text-zinc-500 line-clamp-1 mb-2">{issue.address || issue.location}</p>
                  <div className="flex items-center gap-2 mb-2">
                    {issue.tags?.split(',').map(tag => (
                      <span key={tag} className="px-1.5 py-0.5 rounded bg-zinc-100 text-[10px] font-bold text-zinc-500 uppercase tracking-tighter">@{tag}</span>
                    ))}
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 text-xs text-zinc-400">
                      <span className="flex items-center gap-1"><ThumbsUp className="w-3 h-3" /> {issue.upvotes}</span>
                      <span>•</span>
                      <span>{DateTime.fromISO(issue.created_at).toRelative()}</span>
                    </div>
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleUpvote(issue.id); }}
                      className="p-1.5 hover:bg-zinc-100 rounded-lg transition-colors text-zinc-400 hover:text-black"
                    >
                      <ThumbsUp className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-zinc-900 rounded-3xl p-6 md:p-10 text-white overflow-hidden relative">
          <div className="relative z-10 max-w-2xl">
            <h2 className="text-2xl md:text-4xl font-bold mb-2">Community Impact</h2>
            <p className="text-zinc-400 md:text-lg mb-6">See how your reports are making a difference in the city.</p>
            <div className="grid grid-cols-3 gap-4 md:gap-8">
              <div>
                <div className="text-2xl md:text-4xl font-bold">{issues.filter(i => i.status === 'resolved').length}</div>
                <div className="text-[10px] md:text-xs uppercase tracking-wider text-zinc-500 font-bold">Resolved</div>
              </div>
              <div>
                <div className="text-2xl md:text-4xl font-bold">{issues.filter(i => i.status !== 'resolved').length}</div>
                <div className="text-[10px] md:text-xs uppercase tracking-wider text-zinc-500 font-bold">Active</div>
              </div>
              <div>
                <div className="text-2xl md:text-4xl font-bold">1.2k</div>
                <div className="text-[10px] md:text-xs uppercase tracking-wider text-zinc-500 font-bold">Members</div>
              </div>
            </div>
          </div>
          <div className="absolute -right-8 -bottom-8 opacity-10">
            <BarChart3 className="w-48 h-48 md:w-64 md:h-64" />
          </div>
        </section>
      </main>
    </div>
  );
  const ExploreScreen = () => {
    const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');

    const filteredIssues = issues.filter(i => {
      // Add real search logic if needed
      return true;
    });

    return (
      <div className="flex flex-col min-h-screen bg-zinc-50">
        <header className="px-6 pt-12 pb-4 bg-white border-b border-zinc-100">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <button onClick={() => navigate('home', -1)} className="p-2 -ml-2 hover:bg-zinc-100 rounded-full transition-colors">
                <ArrowLeft className="w-6 h-6" />
              </button>
              <h1 className="text-2xl font-bold">Explore Issues</h1>
            </div>
            <div className="flex bg-zinc-100 p-1 rounded-xl">
              <button 
                onClick={() => setViewMode('grid')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'grid' ? 'bg-white shadow-sm' : 'text-zinc-400'}`}
              >
                GRID
              </button>
              <button 
                onClick={() => setViewMode('map')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'map' ? 'bg-white shadow-sm' : 'text-zinc-400'}`}
              >
                MAP
              </button>
            </div>
          </div>
          <div className="relative mb-4">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
            <input type="text" placeholder="Search by category, location..." className="w-full pl-12 pr-4 py-3 bg-zinc-100 rounded-2xl border-none focus:ring-2 focus:ring-black/5 transition-all" />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
            {['All', 'Lighting', 'Roads', 'Sanitation', 'Parks', 'Water'].map(cat => (
              <button key={cat} className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap ${cat === 'All' ? 'bg-black text-white' : 'bg-zinc-100 text-zinc-600'}`}>
                {cat}
              </button>
            ))}
          </div>
        </header>

        <main className="flex-1 max-w-7xl mx-auto w-full relative">
          {viewMode === 'grid' ? (
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredIssues.map(issue => (
                <div key={issue.id} onClick={() => handleViewDetails(issue)} className="card overflow-hidden group cursor-pointer hover:shadow-lg transition-all border border-zinc-100">
                  <div className="aspect-video relative overflow-hidden bg-zinc-100">
                    {issue.image_url ? (
                      <img src={`${API_HOST}${issue.image_url}`} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-300">
                        <Camera className="w-12 h-12" />
                      </div>
                    )}
                    <div className="absolute top-4 left-4">
                      <StatusBadge status={issue.status} />
                    </div>
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleUpvote(issue.id); }}
                      className="absolute bottom-4 right-4 bg-white/90 backdrop-blur p-3 rounded-2xl shadow-xl hover:bg-black hover:text-white transition-all group/btn"
                    >
                      <ThumbsUp className="w-5 h-5 group-active/btn:scale-125 transition-transform" />
                    </button>
                  </div>
                  <div className="p-5">
                    <h3 className="text-lg font-bold mb-1">{issue.title}</h3>
                    <div className="flex items-center gap-1.5 text-zinc-500 text-xs mb-4">
                      <MapPin className="w-3.5 h-3.5" />
                      <span className="truncate">{issue.address || issue.location}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-zinc-400 font-medium">{DateTime.fromISO(issue.created_at).toRelative()}</span>
                      <div className="flex items-center gap-1 text-xs font-bold">
                        <ThumbsUp className="w-3 h-3" /> {issue.upvotes}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="absolute inset-0 h-[calc(100vh-280px)] md:h-[calc(100vh-200px)]">
              {isLoaded ? (
                <GoogleMap
                  mapContainerStyle={{ width: '100%', height: '100%' }}
                  center={{ lat: 19.0760, lng: 72.8777 }}
                  zoom={12}
                  options={{
                    disableDefaultUI: false,
                    styles: [
                      {
                        "featureType": "all",
                        "elementType": "labels.text.fill",
                        "stylers": [{"color": "#7c93a3"}]
                      },
                      {
                        "featureType": "administrative.locality",
                        "elementType": "labels.text.fill",
                        "stylers": [{"color": "#1a1a1a"}]
                      },
                      {
                        "featureType": "water",
                        "elementType": "geometry",
                        "stylers": [{"color": "#e9e9e9"}]
                      },
                      {
                        "featureType": "landscape",
                        "elementType": "geometry",
                        "stylers": [{"color": "#f5f5f5"}]
                      }
                    ]
                  }}
                >
                  {filteredIssues.map(issue => (
                    <Marker 
                      key={issue.id} 
                      position={{ lat: issue.latitude, lng: issue.longitude }} 
                      onClick={() => handleViewDetails(issue)}
                      icon={{
                        url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
                          <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <circle cx="20" cy="20" r="18" fill="white" stroke="black" stroke-width="4"/>
                            <circle cx="20" cy="20" r="8" fill="black"/>
                          </svg>
                        `)}`,
                        scaledSize: new google.maps.Size(30, 30)
                      }}
                    />
                  ))}
                </GoogleMap>
              ) : <div>Loading Map...</div>}
            </div>
          )}
        </main>
      </div>
    );
  };

  const ReportScreen = () => {
    const [title, setTitle] = useState('');
    const [category, setCategory] = useState('Lighting');
    const [description, setDescription] = useState('');
    const [address, setAddress] = useState('');
    const [coords, setCoords] = useState<{ lat: number, lng: number }>({ lat: 19.0760, lng: 72.8777 });
    const [image, setImage] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [taggedAuthorities, setTaggedAuthorities] = useState<string[]>([]);
    const [showTagMenu, setShowTagMenu] = useState(false);
    const [tagSearch, setTagSearch] = useState('');

    const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);

    useEffect(() => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition((pos) => {
          const newCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setCoords(newCoords);
          if (window.google && window.google.maps) {
            const geocoder = new google.maps.Geocoder();
            geocoder.geocode({ location: newCoords }, (results, status) => {
              if (status === 'OK' && results?.[0]) {
                setAddress(results[0].formatted_address);
              } else {
                setAddress("My Current Location");
              }
            });
          } else {
            setAddress("My Current Location");
          }
        });
      }
    }, [isLoaded]);

    const handlePlaceChanged = () => {
      const place = autocompleteRef.current?.getPlace();
      if (place?.geometry?.location) {
        const newCoords = { lat: place.geometry.location.lat(), lng: place.geometry.location.lng() };
        setCoords(newCoords);
        setAddress(place.formatted_address || place.name || '');
      }
    };

    const handleMapClick = async (e: google.maps.MapMouseEvent) => {
      if (e.latLng) {
        const lat = e.latLng.lat();
        const lng = e.latLng.lng();
        setCoords({ lat, lng });
        if (isLoaded) {
          const geocoder = new google.maps.Geocoder();
          geocoder.geocode({ location: { lat, lng } }, (results, status) => {
            if (status === 'OK' && results?.[0]) setAddress(results[0].formatted_address);
          });
        }
      }
    };

    const handleDescriptionChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const val = e.target.value;
      setDescription(val);
      const lastWord = val.split(' ').pop() || '';
      if (lastWord.startsWith('@')) {
        setTagSearch(lastWord.slice(1));
        setShowTagMenu(true);
      } else {
        setShowTagMenu(false);
      }
    };

    const addTag = (tagName: string) => {
      if (!taggedAuthorities.includes(tagName)) setTaggedAuthorities([...taggedAuthorities, tagName]);
      setShowTagMenu(false);
    };

    const handleSubmit = async () => {
      if (!title || !description) return showMessage('error', 'Please fill in required fields');
      setLoading(true);
      try {
        const formData = new FormData();
        formData.append('title', title);
        formData.append('category', category);
        formData.append('description', description);
        formData.append('location', address || `${coords.lat},${coords.lng}`);
        formData.append('address', address);
        formData.append('latitude', coords.lat.toString());
        formData.append('longitude', coords.lng.toString());
        formData.append('tags', taggedAuthorities.join(','));
        if (image) formData.append('image', image);

        await axios.post(`${API_URL}/issues`, formData, { headers: { Authorization: `Bearer ${token}` } });
        showMessage('success', 'Reported!');
        fetchIssues();
        navigate('home', -1);
      } catch (err) {
        showMessage('error', 'Failed');
      } finally {
        setLoading(false);
      }
    };

    const categories = [
      { name: 'Roads', icon: <MapIcon className="w-4 h-4" /> },
      { name: 'Water', icon: <Search className="w-4 h-4" /> }, // Search as placeholder for water-like icon
      { name: 'Lighting', icon: <Plus className="w-4 h-4" /> },
      { name: 'Sanitation', icon: <CheckCircle2 className="w-4 h-4" /> },
      { name: 'Parks', icon: <MapPin className="w-4 h-4" /> }
    ];

    return (
      <div className="flex flex-col min-h-screen bg-white">
        <header className="px-6 pt-12 pb-4 flex items-center justify-between max-w-4xl mx-auto w-full">
          <button onClick={() => navigate('home', -1)}><ArrowLeft className="w-6 h-6" /></button>
          <h1 className="text-xl font-bold">Report Issue</h1>
          <div className="w-10"></div>
        </header>

        <main className="flex-1 p-6 space-y-8 max-w-4xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 gap-10">
          <div className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-zinc-400">Category</label>
              <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                {categories.map(cat => (
                  <button 
                    key={cat.name} 
                    onClick={() => setCategory(cat.name)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all border ${category === cat.name ? 'bg-black text-white border-black shadow-lg scale-105' : 'bg-zinc-50 text-zinc-500 border-zinc-100 hover:border-zinc-300'}`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-zinc-400">Problem Details</label>
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="input-field" />
              <div className="relative">
                <textarea value={description} onChange={handleDescriptionChange} placeholder="Description with @tags..." className="input-field h-32" />
                {showTagMenu && (
                  <div className="absolute bottom-full bg-white shadow-xl rounded-xl p-2 z-50">
                    {authorities.filter(a => a.name.toLowerCase().includes(tagSearch.toLowerCase())).map(a => (
                      <button key={a.id} onClick={() => addTag(a.name)} className="block w-full text-left p-2 hover:bg-zinc-50">{a.name}</button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <label className="block w-full aspect-video border-2 border-dashed rounded-3xl cursor-pointer">
              {imagePreview ? <img src={imagePreview} className="w-full h-full object-cover rounded-3xl" /> : <div className="flex items-center justify-center h-full">Upload Photo</div>}
              <input type="file" className="hidden" onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) { setImage(f); setImagePreview(URL.createObjectURL(f)); }
              }} />
            </label>
          </div>
          <div className="space-y-4">
            {isLoaded ? (
              <>
                <Autocomplete onLoad={a => autocompleteRef.current = a} onPlaceChanged={handlePlaceChanged}>
                  <input type="text" value={address} onChange={e => setAddress(e.target.value)} placeholder="Search location..." className="input-field" />
                </Autocomplete>
                <div className="h-64 rounded-3xl overflow-hidden border">
                  <GoogleMap mapContainerStyle={{width: '100%', height: '100%'}} center={coords} zoom={16} onClick={handleMapClick} options={{disableDefaultUI: false}}>
                    <Marker position={coords} />
                  </GoogleMap>
                </div>
              </>
            ) : <div>Loading Map...</div>}
            <button onClick={handleSubmit} disabled={loading} className="btn-primary w-full py-4 uppercase font-bold">Submit</button>
          </div>
        </main>
      </div>
    );
  };

  const DetailsScreen = () => {
    if (!selectedIssue) return null;
    return (
      <div className="flex flex-col min-h-screen bg-white">
        <header className="px-6 pt-12 flex justify-between">
          <button onClick={() => navigate('explore', -1)}><ArrowLeft className="w-6 h-6" /></button>
          <StatusBadge status={selectedIssue.status} />
        </header>
        <main className="p-6 max-w-2xl mx-auto w-full">
          {selectedIssue.image_url && (
            <div className="w-full aspect-video rounded-3xl overflow-hidden mb-6 bg-zinc-100">
              <img 
                src={`${API_HOST}${selectedIssue.image_url}`} 
                className="w-full h-full object-cover" 
                alt=""
                referrerPolicy="no-referrer"
              />
            </div>
          )}
          <h1 className="text-3xl font-bold mb-2">{selectedIssue.title}</h1>
          <p className="text-zinc-500 mb-6">{selectedIssue.address || selectedIssue.location}</p>
          
          <div className="bg-zinc-50 rounded-3xl p-8 mb-10">
            <h2 className="text-sm font-bold uppercase tracking-widest text-zinc-400 mb-6">Status Timeline</h2>
            <div className="space-y-8">
              <div className="flex gap-4">
                <div className="flex flex-col items-center">
                  <div className="w-4 h-4 rounded-full bg-black"></div>
                  <div className="w-0.5 h-full bg-zinc-200 mt-2"></div>
                </div>
                <div>
                  <h3 className="font-bold text-sm">Issue Reported</h3>
                  <p className="text-xs text-zinc-500 mt-1">{DateTime.fromISO(selectedIssue.created_at).toLocaleString(DateTime.DATETIME_MED)}</p>
                  <p className="text-sm text-zinc-600 mt-2">Citizens have reported this issue. Awaiting review from local authorities.</p>
                </div>
              </div>

              {selectedIssue.status !== 'pending' && (
                <div className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className="w-4 h-4 rounded-full bg-blue-500"></div>
                    {selectedIssue.status === 'resolved' && <div className="w-0.5 h-full bg-zinc-200 mt-2"></div>}
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-blue-600">In Progress</h3>
                    <p className="text-xs text-zinc-500 mt-1">Updates received recently</p>
                    <p className="text-sm text-zinc-600 mt-2">Authorities are currently working on resolving this issue. Expected resolution times vary by category.</p>
                  </div>
                </div>
              )}

              {selectedIssue.status === 'resolved' && (
                <div className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className="w-4 h-4 rounded-full bg-emerald-500"></div>
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-emerald-600">Resolved</h3>
                    <p className="text-xs text-zinc-500 mt-1">Confirmed completion</p>
                    <p className="text-sm text-zinc-600 mt-2">The issue has been successfully resolved. Thank you for your contribution to the city!</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <h2 className="text-sm font-bold uppercase tracking-widest text-zinc-400 mb-4">Description</h2>
          <p className="text-lg leading-relaxed text-zinc-800">{selectedIssue.description}</p>
        </main>
      </div>
    );
  };

  const DashboardScreen = () => {
    const [myIssues, setMyIssues] = useState<Issue[]>([]);
    
    useEffect(() => {
      axios.get(`${API_URL}/issues/my`, { headers: { Authorization: `Bearer ${token}` }})
        .then(res => setMyIssues(res.data));
    }, []);

    return (
      <div className="flex flex-col min-h-screen bg-zinc-50">
        <header className="px-6 pt-16 pb-10 bg-white border-b border-zinc-100">
          <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center gap-6 md:gap-12">
            <div className="w-24 h-24 md:w-32 md:h-32 rounded-full bg-black text-white flex items-center justify-center text-4xl font-bold shadow-2xl ring-4 ring-zinc-50">
              {user?.email?.[0]?.toUpperCase() || '?'}
            </div>
            <div className="text-center md:text-left space-y-4">
              <div className="flex flex-col md:flex-row md:items-center gap-4">
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight">{user?.email?.split('@')[0]}</h1>
                <div className="flex gap-2 justify-center">
                  <button className="px-4 py-1.5 bg-zinc-100 rounded-lg text-sm font-bold hover:bg-zinc-200 transition-colors">Edit Profile</button>
                  <button onClick={handleLogout} className="p-2 bg-zinc-100 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"><LogOut className="w-4 h-4" /></button>
                </div>
              </div>
              <div className="flex justify-center md:justify-start gap-8">
                <div className="flex flex-col md:flex-row md:gap-1 items-center">
                  <span className="font-bold text-xl">{myIssues.length}</span>
                  <span className="text-zinc-500 text-sm">Reports</span>
                </div>
                <div className="flex flex-col md:flex-row md:gap-1 items-center">
                  <span className="font-bold text-xl text-emerald-600">
                    {myIssues.reduce((acc, issue) => acc + (issue.status === 'resolved' ? 50 : 10), 0) + (myIssues.reduce((acc, i) => acc + i.upvotes, 0) * 2)}
                  </span>
                  <span className="text-zinc-500 text-sm">Impact Points</span>
                </div>
              </div>
              <div className="flex gap-2">
                <div className="px-3 py-1 bg-zinc-100 rounded-full text-[10px] font-bold uppercase tracking-wider text-zinc-500">Citizen Reporter</div>
                {myIssues.filter(i => i.status === 'resolved').length > 0 && (
                  <div className="px-3 py-1 bg-emerald-50 rounded-full text-[10px] font-bold uppercase tracking-wider text-emerald-600 border border-emerald-100">Local Guardian</div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-6 md:p-10 max-w-4xl mx-auto w-full">
          <div className="flex items-center gap-2 mb-8 border-t border-zinc-200 justify-center pt-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-black border-t-2 border-black -mt-[17px] pt-4">
              <BarChart3 className="w-4 h-4" /> My Submissions
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {myIssues.map(issue => (
              <div 
                key={issue.id} 
                onClick={() => handleViewDetails(issue)}
                className="card overflow-hidden group cursor-pointer hover:shadow-xl transition-all border border-zinc-100"
              >
                <div className="aspect-video relative overflow-hidden bg-zinc-100">
                  {issue.image_url ? (
                    <img src={`${API_HOST}${issue.image_url}`} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-zinc-300">
                      <Camera className="w-12 h-12" />
                    </div>
                  )}
                  <div className="absolute top-4 left-4">
                    <StatusBadge status={issue.status} />
                  </div>
                </div>
                <div className="p-5">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="text-lg font-bold mb-1 truncate">{issue.title}</h3>
                    <button className="p-2 hover:bg-zinc-100 rounded-full transition-colors">
                      <MoreVertical className="w-4 h-4 text-zinc-400" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 text-zinc-500 text-xs mb-3">
                    <MapPin className="w-4 h-4" />
                    <span className="truncate">{issue.address || issue.location}</span>
                  </div>
                  <p className="text-zinc-600 text-sm line-clamp-2 mb-4">{issue.description}</p>
                  <div className="flex items-center justify-between pt-4 border-t border-zinc-50">
                    <span className="text-xs text-zinc-400 font-medium">{DateTime.fromISO(issue.created_at).toRelative()}</span>
                    <span className="text-xs font-bold text-black flex items-center gap-1">
                      Details <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </div>
            ))}
            {myIssues.length === 0 && (
              <div className="col-span-full py-20 text-center space-y-4">
                <div className="w-20 h-20 bg-zinc-100 rounded-full flex items-center justify-center mx-auto text-zinc-400">
                  <AlertCircle className="w-10 h-10" />
                </div>
                <div>
                  <h3 className="text-xl font-bold">No Reports Yet</h3>
                  <p className="text-zinc-500">Your submissions will appear here like a feed.</p>
                </div>
                <button onClick={() => navigate('report', 2)} className="btn-primary px-8 py-3">Start Reporting</button>
              </div>
            )}
          </div>
        </main>
      </div>
    );
  };

  const AdminScreen = () => {
    const [categoryFilter, setCategoryFilter] = useState('All');
    const categories = ['Roads', 'Water', 'Lighting', 'Sanitation', 'Parks'];
    
    const filteredIssues = categoryFilter === 'All' 
      ? issues 
      : issues.filter(i => i.category === categoryFilter);

    const handleStatusUpdate = async (id: number, status: string) => {
      try {
        await axios.patch(`${API_URL}/admin/issues/${id}/status`, { status }, { headers: { Authorization: `Bearer ${token}` } });
        fetchIssues();
      } catch (err) { showMessage('error', 'Update failed'); }
    };

    const handleDelete = async (id: number) => {
      if (!confirm('Are you sure you want to delete this report? This cannot be undone.')) return;
      try {
        await axios.delete(`${API_URL}/admin/issues/${id}`, { headers: { Authorization: `Bearer ${token}` } });
        showMessage('success', 'Report deleted successfully');
        fetchIssues();
      } catch (err) { showMessage('error', 'Delete failed'); }
    };

    return (
      <div className="flex flex-col min-h-screen bg-[#0a0a0a] text-white">
        <header className="px-8 py-10 border-b border-zinc-900 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2">Admin Panel</h1>
            <p className="text-zinc-500">Manage civic reports and status updates.</p>
          </div>
          <div className="flex items-center gap-4 bg-zinc-900 p-2 rounded-2xl border border-zinc-800">
            <Filter className="w-4 h-4 text-zinc-500 ml-2" />
            <select 
              value={categoryFilter} 
              onChange={e => setCategoryFilter(e.target.value)} 
              className="bg-transparent border-none text-sm font-bold py-1 pr-8 focus:ring-0 cursor-pointer text-zinc-300"
            >
              <option value="All">All Categories</option>
              {categories.map(cat => (
                <option key={cat} value={cat} className="bg-zinc-900">{cat}</option>
              ))}
            </select>
          </div>
        </header>
        <main className="p-8 max-w-7xl mx-auto w-full">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredIssues.map(issue => (
              <div key={issue.id} className="bg-zinc-900 p-6 rounded-3xl border border-zinc-800 flex flex-col">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex gap-2">
                    <StatusBadge status={issue.status} />
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-zinc-800 text-zinc-400 border border-zinc-700 uppercase tracking-tighter">
                      {issue.category}
                    </span>
                  </div>
                  <select 
                    value={issue.status} 
                    onChange={e => handleStatusUpdate(issue.id, e.target.value)} 
                    className="bg-zinc-800 text-xs text-zinc-300 rounded-lg px-3 py-1.5 border-none focus:ring-2 focus:ring-white/10 outline-none transition-all cursor-pointer"
                  >
                    <option value="pending">Pending</option>
                    <option value="in-progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>

                {issue.image_url && (
                  <div className="aspect-video w-full rounded-2xl overflow-hidden mb-4 bg-zinc-800">
                    <img 
                      src={`${API_HOST}${issue.image_url}`} 
                      className="w-full h-full object-cover" 
                      alt="" 
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}

                <h3 className="font-bold text-lg mb-2 text-white">{issue.title}</h3>
                <p className="text-sm text-zinc-400 mb-4 line-clamp-3">{issue.description}</p>
                
                <div className="mt-auto space-y-4">
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <MapPin className="w-3.5 h-3.5" />
                    <span className="truncate">{issue.address || issue.location}</span>
                  </div>
                  
                  <div className="flex flex-wrap gap-1.5">
                    {issue.tags?.split(',').filter(Boolean).map(tag => (
                      <span key={tag} className="text-[10px] bg-zinc-800 text-zinc-400 font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                        @{tag}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-zinc-800/50">
                    <span className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest">
                      ID: #{issue.id}
                    </span>
                    <div className="flex items-center gap-3">
                      <button 
                        onClick={() => handleViewDetails(issue)}
                        className="text-xs font-bold text-zinc-400 hover:text-white transition-colors flex items-center gap-1"
                      >
                        Inspect <ChevronRight className="w-3 h-3" />
                      </button>
                      <button 
                        onClick={() => handleDelete(issue.id)}
                        className="text-xs font-bold text-red-500 hover:text-red-400 transition-colors flex items-center gap-1 p-1.5 rounded-lg hover:bg-red-500/10"
                        title="Delete report"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </main>
      </div>
    );
  };

  return (
    <div className="bg-zinc-50 min-h-screen flex">
      {/* Sidebar Navigation - Always Visible */}
      {!['auth', 'adminAuth'].includes(currentScreen) && (
        <nav className="fixed top-0 left-0 h-full w-20 bg-white border-r z-50 flex flex-col items-center py-8 space-y-10 shadow-sm">
          <button onClick={() => navigate('home', -1)} className={`p-2 rounded-xl transition-all ${currentScreen === 'home' ? 'bg-black text-white shadow-lg' : 'text-zinc-400 hover:bg-zinc-50 hover:text-black'}`} title="Home"><HomeIcon className="w-6 h-6" /></button>
          <button onClick={() => navigate('explore', 1)} className={`p-2 rounded-xl transition-all ${currentScreen === 'explore' ? 'bg-black text-white shadow-lg' : 'text-zinc-400 hover:bg-zinc-50 hover:text-black'}`} title="Explore"><Search className="w-6 h-6" /></button>
          <button onClick={() => navigate('report', 1)} className={`p-3 rounded-full transition-all ${currentScreen === 'report' ? 'bg-black text-white shadow-lg scale-110' : 'bg-black text-white shadow-md hover:scale-110 hover:shadow-lg'}`} title="Report Issue"><Plus className="w-6 h-6" /></button>
          <button onClick={() => navigate('dashboard', 1)} className={`p-2 rounded-xl transition-all ${currentScreen === 'dashboard' ? 'bg-black text-white shadow-lg' : 'text-zinc-400 hover:bg-zinc-50 hover:text-black'}`} title="Profile"><User className="w-6 h-6" /></button>
          <button onClick={() => navigate('admin', 1)} className={`p-2 rounded-xl transition-all ${currentScreen === 'admin' ? 'bg-black text-white shadow-lg' : 'text-zinc-400 hover:bg-zinc-50 hover:text-black'}`} title="Admin Panel"><ShieldCheck className="w-6 h-6" /></button>
        </nav>
      )}

      {/* Main Content Area */}
      <div className={`flex-1 ${!['auth', 'adminAuth'].includes(currentScreen) ? 'pl-20' : ''} relative bg-white min-h-screen`}>
        <AnimatePresence>
          {message && <motion.div initial={{y:-100}} animate={{y:0}} exit={{y:-100}} className={`fixed top-6 left-1/2 -translate-x-1/2 z-[100] px-6 py-3 rounded-2xl text-white font-bold shadow-2xl ${message.type === 'success' ? 'bg-emerald-500' : 'bg-rose-500'}`}>{message.text}</motion.div>}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.div 
            key={currentScreen} 
            variants={pageVariants} 
            initial="initial" 
            animate="animate" 
            exit="exit" 
            className="w-full min-h-screen"
          >
            {currentScreen === 'home' && <HomeScreen />}
            {currentScreen === 'explore' && <ExploreScreen />}
            {currentScreen === 'dashboard' && <DashboardScreen />}
            {currentScreen === 'report' && <ReportScreen />}
            {currentScreen === 'details' && <DetailsScreen />}
            {currentScreen === 'admin' && <AdminScreen />}
            {currentScreen === 'auth' && <AuthWrapper />}
            {currentScreen === 'adminAuth' && <AuthWrapper isAdmin={true} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
