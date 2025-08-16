import React, { useState, useRef, useEffect } from 'react';
import './App.css';
import { Button } from './components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './components/ui/card';
import { Badge } from './components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Input } from './components/ui/input';
import { Textarea } from './components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Mic, MicOff, Play, Pause, RotateCcw, Plus, Trash2, Star, Users, BookOpen, Volume2, Edit, Save, CheckCircle } from 'lucide-react';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';

function App() {
  const [questions, setQuestions] = useState([]);
  const [selectedQuestions, setSelectedQuestions] = useState([]);
  const [questionAnswers, setQuestionAnswers] = useState({}); // Store text answers for each question
  const [practiceSession, setPracticeSession] = useState(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingType, setRecordingType] = useState(null); // 'teacher' or 'child'
  const [voiceSamples, setVoiceSamples] = useState({ teacher: null, child: null });
  const [isPlaying, setIsPlaying] = useState(false);
  const [playingType, setPlayingType] = useState(null); // 'question' or 'answer'
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newQuestionType, setNewQuestionType] = useState('personal');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [editingAnswer, setEditingAnswer] = useState(false);
  const [trainingMode, setTrainingMode] = useState(false); // New training/quiz mode
  const [autoPlay, setAutoPlay] = useState(false);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const speechSynthRef = useRef(null);

  // Fetch questions on component mount
  useEffect(() => {
    fetchQuestions();
    loadVoiceSamples();
  }, []);

  // Load saved voice samples from localStorage
  const loadVoiceSamples = () => {
    const savedTeacher = localStorage.getItem('teacherVoiceSample');
    const savedChild = localStorage.getItem('childVoiceSample');
    if (savedTeacher && savedChild) {
      setVoiceSamples({
        teacher: savedTeacher,
        child: savedChild
      });
    }
  };

  const fetchQuestions = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/questions`);
      setQuestions(response.data);
    } catch (error) {
      console.error('Error fetching questions:', error);
    }
  };

  const createCustomQuestion = async () => {
    if (!newQuestionText.trim()) return;

    try {
      const response = await axios.post(`${BACKEND_URL}/api/questions`, {
        text: newQuestionText,
        category: "custom",
        type: newQuestionType
      });
      
      setQuestions([...questions, response.data]);
      setNewQuestionText('');
      setNewQuestionType('personal');
      setIsDialogOpen(false);
    } catch (error) {
      console.error('Error creating question:', error);
    }
  };

  const deleteQuestion = async (questionId) => {
    try {
      await axios.delete(`${BACKEND_URL}/api/questions/${questionId}`);
      setQuestions(questions.filter(q => q.id !== questionId));
      setSelectedQuestions(selectedQuestions.filter(id => id !== questionId));
      // Remove answer for deleted question
      const newAnswers = { ...questionAnswers };
      delete newAnswers[questionId];
      setQuestionAnswers(newAnswers);
    } catch (error) {
      console.error('Error deleting question:', error);
    }
  };

  const toggleQuestionSelection = (questionId) => {
    if (selectedQuestions.includes(questionId)) {
      setSelectedQuestions(selectedQuestions.filter(id => id !== questionId));
      // Remove answer when deselecting question
      const newAnswers = { ...questionAnswers };
      delete newAnswers[questionId];
      setQuestionAnswers(newAnswers);
    } else if (selectedQuestions.length < 15) {
      setSelectedQuestions([...selectedQuestions, questionId]);
    }
  };

  // Record voice samples (one-time for teacher and child)
  const startVoiceRecording = async (type) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        const reader = new FileReader();
        reader.onload = () => {
          const base64Audio = reader.result;
          setVoiceSamples(prev => ({
            ...prev,
            [type]: base64Audio
          }));
          // Save to localStorage
          localStorage.setItem(`${type}VoiceSample`, base64Audio);
        };
        reader.readAsDataURL(audioBlob);

        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingType(type);
    } catch (error) {
      console.error('Error starting recording:', error);
      alert('Unable to access microphone. Please check your permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setRecordingType(null);
    }
  };

  // Text-to-Speech functionality
  const speakText = (text, voiceType) => {
    if ('speechSynthesis' in window) {
      // Stop any ongoing speech
      window.speechSynthesis.cancel();
      
      const utterance = new SpeechSynthesisUtterance(text);
      
      // Configure voice based on type
      const voices = window.speechSynthesis.getVoices();
      if (voiceType === 'teacher') {
        // Use a more mature/adult voice for teacher
        const adultVoice = voices.find(voice => 
          voice.name.includes('Female') || voice.name.includes('Woman') || voice.gender === 'female'
        ) || voices.find(voice => !voice.name.includes('Child'));
        if (adultVoice) utterance.voice = adultVoice;
        utterance.pitch = 1.0;
        utterance.rate = 0.9;
      } else {
        // Use a higher pitch for child voice
        const childVoice = voices.find(voice => 
          voice.name.includes('Child') || voice.name.includes('Kid')
        ) || voices[0];
        if (childVoice) utterance.voice = childVoice;
        utterance.pitch = 1.4;
        utterance.rate = 1.0;
      }

      utterance.onstart = () => {
        setIsPlaying(true);
        setPlayingType(voiceType);
      };

      utterance.onend = () => {
        setIsPlaying(false);
        setPlayingType(null);
        
        // Auto-play answer after question in training mode
        if (voiceType === 'question' && autoPlay && trainingMode) {
          const currentQuestion = questions.find(q => q.id === selectedQuestions[currentQuestionIndex]);
          const answer = questionAnswers[currentQuestion?.id];
          if (answer && answer.trim()) {
            setTimeout(() => speakText(answer, 'answer'), 1000);
          }
        }
      };

      utterance.onerror = () => {
        setIsPlaying(false);
        setPlayingType(null);
      };

      speechSynthRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    } else {
      alert('Text-to-speech is not supported in your browser.');
    }
  };

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
      setPlayingType(null);
    }
  };

  const handleAnswerChange = (questionId, answer) => {
    setQuestionAnswers(prev => ({
      ...prev,
      [questionId]: answer
    }));
  };

  const saveCurrentAnswer = () => {
    const currentQuestion = questions.find(q => q.id === selectedQuestions[currentQuestionIndex]);
    if (currentQuestion) {
      handleAnswerChange(currentQuestion.id, currentAnswer);
      setEditingAnswer(false);
    }
  };

  const startPracticeSession = () => {
    if (selectedQuestions.length !== 15) {
      alert('Please select exactly 15 questions for practice.');
      return;
    }

    // Check if all selected questions have answers
    const unansweredQuestions = selectedQuestions.filter(qId => 
      !questionAnswers[qId] || !questionAnswers[qId].trim()
    );

    if (unansweredQuestions.length > 0) {
      alert(`Please provide answers for all ${selectedQuestions.length} selected questions before starting practice.`);
      return;
    }

    setPracticeSession({ id: Date.now(), selected_questions: selectedQuestions });
    setCurrentQuestionIndex(0);
    setTrainingMode(false);
  };

  const startTrainingMode = () => {
    if (selectedQuestions.length !== 15) {
      alert('Please select exactly 15 questions for training.');
      return;
    }

    // Check if all selected questions have answers
    const unansweredQuestions = selectedQuestions.filter(qId => 
      !questionAnswers[qId] || !questionAnswers[qId].trim()
    );

    if (unansweredQuestions.length > 0) {
      alert(`Please provide answers for all ${selectedQuestions.length} selected questions before starting training.`);
      return;
    }

    setPracticeSession({ id: Date.now(), selected_questions: selectedQuestions });
    setCurrentQuestionIndex(0);
    setTrainingMode(true);
    setAutoPlay(true);
  };

  const nextQuestion = () => {
    if (currentQuestionIndex < selectedQuestions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
      stopSpeaking(); // Stop any ongoing speech
    }
  };

  const previousQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
      stopSpeaking(); // Stop any ongoing speech
    }
  };

  const resetSession = () => {
    setPracticeSession(null);
    setCurrentQuestionIndex(0);
    setTrainingMode(false);
    setAutoPlay(false);
    stopSpeaking();
  };

  const getQuestionsByCategory = (category) => {
    return questions.filter(q => q.category === category);
  };

  const getQuestionTypeLabel = (type) => {
    const labels = {
      name: 'Name',
      color: 'Colors', 
      number: 'Numbers',
      shape: 'Shapes',
      general: 'General',
      personal: 'Personal'
    };
    return labels[type] || type;
  };

  const getQuestionTypeColor = (type) => {
    const colors = {
      name: 'bg-pink-100 text-pink-800',
      color: 'bg-red-100 text-red-800',
      number: 'bg-blue-100 text-blue-800', 
      shape: 'bg-green-100 text-green-800',
      general: 'bg-purple-100 text-purple-800',
      personal: 'bg-orange-100 text-orange-800'
    };
    return colors[type] || 'bg-gray-100 text-gray-800';
  };

  // Load voices when component mounts
  useEffect(() => {
    if ('speechSynthesis' in window) {
      const loadVoices = () => {
        window.speechSynthesis.getVoices();
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  // Set current answer when question changes in practice mode
  useEffect(() => {
    if (practiceSession && selectedQuestions.length > 0) {
      const currentQuestion = questions.find(q => q.id === selectedQuestions[currentQuestionIndex]);
      if (currentQuestion) {
        setCurrentAnswer(questionAnswers[currentQuestion.id] || '');
      }
    }
  }, [currentQuestionIndex, practiceSession, selectedQuestions, questions, questionAnswers]);

  if (practiceSession) {
    const currentQuestion = questions.find(q => q.id === selectedQuestions[currentQuestionIndex]);
    const progress = ((currentQuestionIndex + 1) / selectedQuestions.length) * 100;

    if (trainingMode) {
      // Interactive Training Mode
      return (
        <div className="min-h-screen training-bg">
          <div className="container mx-auto p-4">
            {/* Header */}
            <div className="text-center mb-8">
              <h1 className="text-4xl font-bold text-white mb-2">🎓 Interactive Training</h1>
              <p className="text-xl text-white/90">Question {currentQuestionIndex + 1} of {selectedQuestions.length}</p>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-white/20 rounded-full h-3 mb-8">
              <div 
                className="bg-gradient-to-r from-green-400 to-blue-500 h-3 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              ></div>
            </div>

            {/* Training Interface */}
            <Card className="max-w-4xl mx-auto mb-8 shadow-2xl border-0">
              <CardHeader className="bg-gradient-to-r from-green-400 to-blue-500 text-white rounded-t-lg">
                <CardTitle className="text-2xl text-center flex items-center justify-center gap-2">
                  <Volume2 className="w-8 h-8" />
                  {currentQuestion?.text}
                </CardTitle>
                <Badge className={`w-fit mx-auto ${getQuestionTypeColor(currentQuestion?.type)}`}>
                  {getQuestionTypeLabel(currentQuestion?.type)}
                </Badge>
              </CardHeader>
              <CardContent className="p-8">
                <div className="grid md:grid-cols-2 gap-8">
                  {/* Question Audio */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-700 flex items-center gap-2">
                      <Users className="w-5 h-5" />
                      Teacher Question
                    </h3>
                    <div className="p-4 bg-blue-50 rounded-lg">
                      <p className="text-lg font-medium mb-4">"{currentQuestion?.text}"</p>
                      <Button 
                        onClick={() => playingType === 'question' && isPlaying ? stopSpeaking() : speakText(currentQuestion?.text, 'question')}
                        className={`w-full ${playingType === 'question' && isPlaying ? 'bg-red-500 hover:bg-red-600' : 'bg-blue-500 hover:bg-blue-600'} text-white`}
                      >
                        {playingType === 'question' && isPlaying ? (
                          <>
                            <Pause className="w-4 h-4 mr-2" />
                            Stop Question
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-4 h-4 mr-2" />
                            Play Question
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  {/* Answer Audio */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-700 flex items-center gap-2">
                      <Star className="w-5 h-5" />
                      Child Answer
                    </h3>
                    <div className="p-4 bg-green-50 rounded-lg">
                      <p className="text-lg font-medium mb-4">"{questionAnswers[currentQuestion?.id] || 'No answer provided'}"</p>
                      <Button 
                        onClick={() => playingType === 'answer' && isPlaying ? stopSpeaking() : speakText(questionAnswers[currentQuestion?.id], 'answer')}
                        className={`w-full ${playingType === 'answer' && isPlaying ? 'bg-red-500 hover:bg-red-600' : 'bg-green-500 hover:bg-green-600'} text-white`}
                        disabled={!questionAnswers[currentQuestion?.id]?.trim()}
                      >
                        {playingType === 'answer' && isPlaying ? (
                          <>
                            <Pause className="w-4 h-4 mr-2" />
                            Stop Answer
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-4 h-4 mr-2" />
                            Play Answer
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Auto-play controls */}
                <div className="mt-6 text-center">
                  <div className="flex items-center justify-center gap-4 mb-4">
                    <label className="flex items-center gap-2">
                      <input 
                        type="checkbox" 
                        checked={autoPlay}
                        onChange={(e) => setAutoPlay(e.target.checked)}
                        className="w-4 h-4"
                      />
                      <span>Auto-play Answer after Question</span>
                    </label>
                  </div>
                  
                  <Button 
                    onClick={() => {
                      speakText(currentQuestion?.text, 'question');
                    }}
                    className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white px-8 py-3"
                    disabled={isPlaying}
                  >
                    <Play className="w-4 h-4 mr-2" />
                    Start Interactive Practice  
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Navigation */}
            <div className="flex justify-center gap-4 mb-8">
              <Button 
                onClick={previousQuestion}
                disabled={currentQuestionIndex === 0}
                variant="outline"
                className="bg-white/90 hover:bg-white"
              >
                Previous
              </Button>
              <Button 
                onClick={nextQuestion}
                disabled={currentQuestionIndex === selectedQuestions.length - 1}
                className="bg-gradient-to-r from-orange-500 to-yellow-500 hover:from-orange-600 hover:to-yellow-600 text-white"
              >
                Next
              </Button>
            </div>

            {/* End Training */}
            <div className="text-center">
              <Button 
                onClick={resetSession}
                variant="outline"
                className="bg-white/90 hover:bg-white"
              >
                End Training Session
              </Button>
            </div>
          </div>
        </div>
      );
    }

    // Regular Practice Mode (for editing answers)
    return (
      <div className="min-h-screen practice-session-bg">
        <div className="container mx-auto p-4">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-white mb-2">📝 Practice Setup</h1>
            <p className="text-xl text-white/90">Question {currentQuestionIndex + 1} of {selectedQuestions.length}</p>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-white/20 rounded-full h-3 mb-8">
            <div 
              className="bg-gradient-to-r from-yellow-400 to-orange-500 h-3 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            ></div>
          </div>

          {/* Question and Answer Setup */}
          <Card className="max-w-4xl mx-auto mb-8 shadow-2xl border-0">
            <CardHeader className="bg-gradient-to-r from-purple-400 to-pink-400 text-white rounded-t-lg">
              <CardTitle className="text-2xl text-center flex items-center justify-center gap-2">
                <BookOpen className="w-8 h-8" />
                {currentQuestion?.text}
              </CardTitle>
              <Badge className={`w-fit mx-auto ${getQuestionTypeColor(currentQuestion?.type)}`}>
                {getQuestionTypeLabel(currentQuestion?.type)}
              </Badge>
            </CardHeader>
            <CardContent className="p-8">
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-700 mb-3">Question</h3>
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <p className="text-lg">{currentQuestion?.text}</p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-semibold text-gray-700">Child's Answer</h3>
                    {!editingAnswer && (
                      <Button 
                        onClick={() => {
                          setEditingAnswer(true);
                          setCurrentAnswer(questionAnswers[currentQuestion?.id] || '');
                        }}
                        variant="outline"
                        size="sm"
                      >
                        <Edit className="w-4 h-4 mr-2" />
                        Edit Answer
                      </Button>
                    )}
                  </div>
                  
                  {editingAnswer ? (
                    <div className="space-y-3">
                      <Textarea
                        value={currentAnswer}
                        onChange={(e) => setCurrentAnswer(e.target.value)}
                        placeholder="Type the child's answer here..."
                        rows={4}
                        className="w-full"
                      />
                      <div className="flex gap-2">
                        <Button 
                          onClick={saveCurrentAnswer}
                          className="bg-green-500 hover:bg-green-600 text-white"
                        >
                          <Save className="w-4 h-4 mr-2" />
                          Save Answer
                        </Button>
                        <Button 
                          onClick={() => {
                            setEditingAnswer(false);
                            setCurrentAnswer(questionAnswers[currentQuestion?.id] || '');
                          }}
                          variant="outline"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 bg-green-50 rounded-lg min-h-[100px] flex items-center">
                      {questionAnswers[currentQuestion?.id] ? (
                        <div className="flex items-start gap-3 w-full">
                          <CheckCircle className="w-5 h-5 text-green-600 mt-1 flex-shrink-0" />
                          <p className="text-lg">{questionAnswers[currentQuestion?.id]}</p>
                        </div>
                      ) : (
                        <p className="text-gray-500 italic">No answer provided yet. Click 'Edit Answer' to add one.</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Navigation */}
          <div className="flex justify-center gap-4 mb-8">
            <Button 
              onClick={previousQuestion}
              disabled={currentQuestionIndex === 0}
              variant="outline"
              className="bg-white/90 hover:bg-white"
            >
              Previous
            </Button>
            <Button 
              onClick={nextQuestion}
              disabled={currentQuestionIndex === selectedQuestions.length - 1}
              className="bg-gradient-to-r from-orange-500 to-yellow-500 hover:from-orange-600 hover:to-yellow-600 text-white"
            >
              Next
            </Button>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-center gap-4 mb-8">
            <Button 
              onClick={startTrainingMode}
              className="bg-gradient-to-r from-green-500 to-blue-500 hover:from-green-600 hover:to-blue-600 text-white px-8 py-3"
              disabled={selectedQuestions.some(qId => !questionAnswers[qId]?.trim())}
            >
              <Play className="w-4 h-4 mr-2" />
              Start Interactive Training
            </Button>
            <Button 
              onClick={resetSession}
              variant="outline"
              className="bg-white/90 hover:bg-white"
            >
              Back to Question Selection
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen hero-bg">
      <div className="container mx-auto p-4">
        {/* Hero Section */}
        <div className="text-center py-16 mb-12">
          <div className="max-w-4xl mx-auto">
            <h1 className="text-6xl font-bold text-white mb-6 drop-shadow-lg">
              Kindergarten Interview Prep
            </h1>
            <p className="text-2xl text-white/90 mb-8 drop-shadow">
              Interactive voice training to help your child prepare for school admission interviews
            </p>
            <div className="flex justify-center">
              <img 
                src="https://images.unsplash.com/photo-1679662487821-1e3aae311132?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Nzh8MHwxfHNlYXJjaHwxfHxraW5kZXJnYXJ0ZW4lMjBjaGlsZHJlbnxlbnwwfHx8fDE3NTUzMzcyNzd8MA&ixlib=rb-4.1.0&q=85"
                alt="Kids learning"
                className="rounded-full w-64 h-64 object-cover shadow-2xl border-8 border-white/20"
              />
            </div>
          </div>
        </div>

        {/* Voice Setup Section */}
        {(!voiceSamples.teacher || !voiceSamples.child) && (
          <Card className="max-w-4xl mx-auto mb-8 shadow-2xl border-0">
            <CardHeader className="bg-gradient-to-r from-indigo-400 to-purple-400 text-white">
              <CardTitle className="text-2xl text-center">🎤 Voice Setup (One-Time Setup)</CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="font-semibold">Teacher Voice Sample</h3>
                  <p className="text-sm text-gray-600">Record a sample of the parent/teacher voice</p>
                  {!voiceSamples.teacher ? (
                    <Button 
                      onClick={() => isRecording && recordingType === 'teacher' ? stopRecording() : startVoiceRecording('teacher')}
                      className={`w-full ${isRecording && recordingType === 'teacher' ? 'bg-red-500 hover:bg-red-600' : 'bg-blue-500 hover:bg-blue-600'} text-white`}
                    >
                      {isRecording && recordingType === 'teacher' ? (
                        <>
                          <MicOff className="w-4 h-4 mr-2" />
                          Stop Recording
                        </>
                      ) : (
                        <>
                          <Mic className="w-4 h-4 mr-2" />
                          Record Teacher Voice
                        </>
                      )}
                    </Button>
                  ) : (
                    <div className="flex items-center gap-2 p-3 bg-green-50 rounded-lg">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                      <span className="text-green-700">Teacher voice recorded!</span>
                      <Button 
                        onClick={() => startVoiceRecording('teacher')}
                        variant="outline"
                        size="sm"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </Button>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <h3 className="font-semibold">Child Voice Sample</h3>
                  <p className="text-sm text-gray-600">Record a sample of the child's voice</p>
                  {!voiceSamples.child ? (
                    <Button 
                      onClick={() => isRecording && recordingType === 'child' ? stopRecording() : startVoiceRecording('child')}
                      className={`w-full ${isRecording && recordingType === 'child' ? 'bg-red-500 hover:bg-red-600' : 'bg-green-500 hover:bg-green-600'} text-white`}
                    >
                      {isRecording && recordingType === 'child' ? (
                        <>
                          <MicOff className="w-4 h-4 mr-2" />
                          Stop Recording
                        </>
                      ) : (
                        <>
                          <Mic className="w-4 h-4 mr-2" />
                          Record Child Voice
                        </>
                      )}
                    </Button>
                  ) : (
                    <div className="flex items-center gap-2 p-3 bg-green-50 rounded-lg">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                      <span className="text-green-700">Child voice recorded!</span>
                      <Button 
                        onClick={() => startVoiceRecording('child')}
                        variant="outline"
                        size="sm"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Main Content */}
        <Tabs defaultValue="select" className="max-w-6xl mx-auto">
          <TabsList className="grid w-full grid-cols-2 mb-8 bg-white/90">
            <TabsTrigger value="select" className="text-lg py-3">Select Questions & Answers</TabsTrigger>
            <TabsTrigger value="manage" className="text-lg py-3">Manage Questions</TabsTrigger>
          </TabsList>

          {/* Question Selection Tab */}
          <TabsContent value="select" className="space-y-8">
            <Card className="shadow-2xl border-0">
              <CardHeader className="bg-gradient-to-r from-blue-400 to-purple-400 text-white">
                <CardTitle className="text-2xl text-center">
                  Choose 15 Questions & Provide Answers ({selectedQuestions.length}/15)
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                {/* Preloaded Questions */}
                <div className="mb-8">
                  <h3 className="text-xl font-bold mb-4 text-gray-700">Basic Readiness Questions</h3>
                  <div className="grid gap-4">
                    {getQuestionsByCategory('basic').map(question => (
                      <div 
                        key={question.id}
                        className={`p-4 rounded-lg border-2 transition-all ${
                          selectedQuestions.includes(question.id) 
                            ? 'border-green-500 bg-green-50' 
                            : 'border-gray-200 bg-white hover:border-blue-300 hover:bg-blue-50'
                        }`}
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-3">
                              <input
                                type="checkbox"
                                checked={selectedQuestions.includes(question.id)}
                                onChange={() => toggleQuestionSelection(question.id)}
                                disabled={!selectedQuestions.includes(question.id) && selectedQuestions.length >= 15}
                                className="w-5 h-5"
                              />
                              <div>
                                <p className="font-medium text-gray-800">{question.text}</p>
                                <Badge className={`mt-1 ${getQuestionTypeColor(question.type)}`}>
                                  {getQuestionTypeLabel(question.type)}
                                </Badge>
                              </div>
                            </div>
                          </div>
                        </div>
                        
                        {selectedQuestions.includes(question.id) && (
                          <div className="mt-3 pt-3 border-t border-gray-200">
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Expected Answer:
                            </label>
                            <Textarea
                              value={questionAnswers[question.id] || ''}
                              onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                              placeholder="Type the expected answer for this question..."
                              rows={2}
                              className="w-full"
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Custom Questions */}
                {getQuestionsByCategory('custom').length > 0 && (
                  <div className="mb-8">
                    <h3 className="text-xl font-bold mb-4 text-gray-700">Your Custom Questions</h3>
                    <div className="grid gap-4">
                      {getQuestionsByCategory('custom').map(question => (
                        <div 
                          key={question.id}
                          className={`p-4 rounded-lg border-2 transition-all ${
                            selectedQuestions.includes(question.id) 
                              ? 'border-green-500 bg-green-50' 
                              : 'border-gray-200 bg-white hover:border-blue-300 hover:bg-blue-50'
                          }`}
                        >
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-3">
                                <input
                                  type="checkbox"
                                  checked={selectedQuestions.includes(question.id)}
                                  onChange={() => toggleQuestionSelection(question.id)}
                                  disabled={!selectedQuestions.includes(question.id) && selectedQuestions.length >= 15}
                                  className="w-5 h-5"
                                />
                                <div>
                                  <p className="font-medium text-gray-800">{question.text}</p>
                                  <Badge className={`mt-1 ${getQuestionTypeColor(question.type)}`}>
                                    {getQuestionTypeLabel(question.type)}
                                  </Badge>
                                </div>
                              </div>
                            </div>
                            <Button
                              onClick={() => deleteQuestion(question.id)}
                              variant="outline"
                              size="sm"
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                          
                          {selectedQuestions.includes(question.id) && (
                            <div className="mt-3 pt-3 border-t border-gray-200">
                              <label className="block text-sm font-medium text-gray-700 mb-2">
                                Expected Answer:
                              </label>
                              <Textarea
                                value={questionAnswers[question.id] || ''}
                                onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                                placeholder="Type the expected answer for this question..."
                                rows={2}
                                className="w-full"
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Start Buttons */}
                <div className="text-center pt-6 border-t space-y-4">
                  <div className="flex flex-col sm:flex-row gap-4 justify-center">
                    <Button 
                      onClick={startPracticeSession}
                      disabled={selectedQuestions.length !== 15 || selectedQuestions.some(qId => !questionAnswers[qId]?.trim())}
                      className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white text-lg px-8 py-4"
                      size="lg"
                    >
                      📝 Setup Practice Session
                    </Button>
                    <Button 
                      onClick={startTrainingMode}
                      disabled={selectedQuestions.length !== 15 || selectedQuestions.some(qId => !questionAnswers[qId]?.trim())}
                      className="bg-gradient-to-r from-green-500 to-blue-500 hover:from-green-600 hover:to-blue-600 text-white text-lg px-8 py-4"
                      size="lg"
                    >
                      🎓 Start Interactive Training
                    </Button>
                  </div>
                  {selectedQuestions.length !== 15 && (
                    <p className="text-sm text-gray-500">
                      Please select exactly 15 questions to continue
                    </p>
                  )}
                  {selectedQuestions.length === 15 && selectedQuestions.some(qId => !questionAnswers[qId]?.trim()) && (
                    <p className="text-sm text-orange-600">
                      Please provide answers for all selected questions before starting
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Question Management Tab */}
          <TabsContent value="manage">
            <Card className="shadow-2xl border-0">
              <CardHeader className="bg-gradient-to-r from-purple-400 to-pink-400 text-white">
                <CardTitle className="text-2xl text-center">Manage Questions</CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="mb-6">
                  <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                    <DialogTrigger asChild>
                      <Button className="bg-gradient-to-r from-green-500 to-blue-500 hover:from-green-600 hover:to-blue-600 text-white">
                        <Plus className="w-4 h-4 mr-2" />
                        Add Custom Question
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Add New Custom Question</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <label className="text-sm font-medium">Question Type</label>
                          <Select value={newQuestionType} onValueChange={setNewQuestionType}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="personal">Personal Info</SelectItem>
                              <SelectItem value="name">Name Related</SelectItem>
                              <SelectItem value="general">General</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className="text-sm font-medium">Question Text</label>
                          <Textarea
                            value={newQuestionText}
                            onChange={(e) => setNewQuestionText(e.target.value)}
                            placeholder="Enter your custom question..."
                            rows={3}
                          />
                        </div>
                        <Button onClick={createCustomQuestion} className="w-full">
                          Add Question
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>

                <div className="space-y-4">
                  {questions.map(question => (
                    <div key={question.id} className="p-4 border rounded-lg bg-white">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="font-medium text-gray-800 mb-2">{question.text}</p>
                          <div className="flex gap-2">
                            <Badge className={getQuestionTypeColor(question.type)}>
                              {getQuestionTypeLabel(question.type)}
                            </Badge>
                            <Badge variant={question.is_preloaded ? "default" : "secondary"}>
                              {question.is_preloaded ? 'Preloaded' : 'Custom'}
                            </Badge>
                          </div>
                        </div>
                        {!question.is_preloaded && (
                          <Button
                            onClick={() => deleteQuestion(question.id)}
                            variant="outline"
                            size="sm"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

export default App;