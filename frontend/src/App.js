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
import { Mic, MicOff, Play, Pause, RotateCcw, Plus, Trash2, Star, Users, BookOpen } from 'lucide-react';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';

function App() {
  const [questions, setQuestions] = useState([]);
  const [selectedQuestions, setSelectedQuestions] = useState([]);
  const [practiceSession, setPracticeSession] = useState(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingType, setRecordingType] = useState(null); // 'question' or 'answer'
  const [audioData, setAudioData] = useState({});
  const [isPlaying, setIsPlaying] = useState(false);
  const [playingAudioId, setPlayingAudioId] = useState(null);
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newQuestionType, setNewQuestionType] = useState('personal');
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const audioPlayerRef = useRef(null);

  // Fetch questions on component mount
  useEffect(() => {
    fetchQuestions();
  }, []);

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
    } catch (error) {
      console.error('Error deleting question:', error);
    }
  };

  const toggleQuestionSelection = (questionId) => {
    if (selectedQuestions.includes(questionId)) {
      setSelectedQuestions(selectedQuestions.filter(id => id !== questionId));
    } else if (selectedQuestions.length < 15) {
      setSelectedQuestions([...selectedQuestions, questionId]);
    }
  };

  const startPracticeSession = async () => {
    if (selectedQuestions.length !== 15) {
      alert('Please select exactly 15 questions for practice.');
      return;
    }

    try {
      const response = await axios.post(`${BACKEND_URL}/api/practice-session`, {
        selected_questions: selectedQuestions
      });
      
      setPracticeSession(response.data);
      setCurrentQuestionIndex(0);
      setAudioData({});
    } catch (error) {
      console.error('Error creating practice session:', error);
    }
  };

  const startRecording = async (type) => {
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
          const base64Audio = reader.result.split(',')[1];
          const currentQuestion = questions.find(q => q.id === selectedQuestions[currentQuestionIndex]);
          const audioKey = `${currentQuestion.id}_${type}`;
          
          setAudioData(prev => ({
            ...prev,
            [audioKey]: {
              blob: audioBlob,
              base64: base64Audio,
              url: URL.createObjectURL(audioBlob)
            }
          }));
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

  const playAudio = (audioKey) => {
    if (audioData[audioKey]) {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
      }

      const audio = new Audio(audioData[audioKey].url);
      audioPlayerRef.current = audio;
      
      audio.onplay = () => {
        setIsPlaying(true);
        setPlayingAudioId(audioKey);
      };
      
      audio.onended = () => {
        setIsPlaying(false);
        setPlayingAudioId(null);
      };
      
      audio.onpause = () => {
        setIsPlaying(false);
        setPlayingAudioId(null);
      };

      audio.play().catch(error => {
        console.error('Error playing audio:', error);
      });
    }
  };

  const pauseAudio = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
    }
  };

  const nextQuestion = () => {
    if (currentQuestionIndex < selectedQuestions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  };

  const previousQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  };

  const resetSession = () => {
    setPracticeSession(null);
    setCurrentQuestionIndex(0);
    setAudioData({});
    setSelectedQuestions([]);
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

  if (practiceSession) {
    const currentQuestion = questions.find(q => q.id === selectedQuestions[currentQuestionIndex]);
    const questionAudioKey = `${currentQuestion?.id}_question`;
    const answerAudioKey = `${currentQuestion?.id}_answer`;

    return (
      <div className="min-h-screen practice-session-bg">
        <div className="container mx-auto p-4">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-white mb-2">Interview Practice</h1>
            <p className="text-xl text-white/90">Question {currentQuestionIndex + 1} of {selectedQuestions.length}</p>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-white/20 rounded-full h-3 mb-8">
            <div 
              className="bg-gradient-to-r from-yellow-400 to-orange-500 h-3 rounded-full transition-all duration-300"
              style={{ width: `${((currentQuestionIndex + 1) / selectedQuestions.length) * 100}%` }}
            ></div>
          </div>

          {/* Current Question Card */}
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
              <div className="grid md:grid-cols-2 gap-8">
                {/* Teacher Question Recording */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-700 flex items-center gap-2">
                    <Users className="w-5 h-5" />
                    Teacher Question
                  </h3>
                  <div className="flex flex-col gap-3">
                    {!isRecording || recordingType !== 'question' ? (
                      <Button 
                        onClick={() => startRecording('question')}
                        className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white"
                        disabled={isRecording}
                      >
                        <Mic className="w-4 h-4 mr-2" />
                        Record Question
                      </Button>
                    ) : (
                      <Button 
                        onClick={stopRecording}
                        className="bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white animate-pulse"
                      >
                        <MicOff className="w-4 h-4 mr-2" />
                        Stop Recording
                      </Button>
                    )}
                    
                    {audioData[questionAudioKey] && (
                      <div className="flex gap-2">
                        <Button
                          onClick={() => playingAudioId === questionAudioKey && isPlaying ? pauseAudio() : playAudio(questionAudioKey)}
                          variant="outline"
                          className="flex-1"
                        >
                          {playingAudioId === questionAudioKey && isPlaying ? 
                            <Pause className="w-4 h-4 mr-2" /> : 
                            <Play className="w-4 h-4 mr-2" />
                          }
                          {playingAudioId === questionAudioKey && isPlaying ? 'Pause' : 'Play'}
                        </Button>
                        <Button
                          onClick={() => startRecording('question')}
                          variant="outline"
                          size="icon"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Child Answer Recording */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-700 flex items-center gap-2">
                    <Star className="w-5 h-5" />
                    Child Answer
                  </h3>
                  <div className="flex flex-col gap-3">
                    {!isRecording || recordingType !== 'answer' ? (
                      <Button 
                        onClick={() => startRecording('answer')}
                        className="bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white"
                        disabled={isRecording}
                      >
                        <Mic className="w-4 h-4 mr-2" />
                        Record Answer
                      </Button>
                    ) : (
                      <Button 
                        onClick={stopRecording}
                        className="bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white animate-pulse"
                      >
                        <MicOff className="w-4 h-4 mr-2" />
                        Stop Recording
                      </Button>
                    )}
                    
                    {audioData[answerAudioKey] && (
                      <div className="flex gap-2">
                        <Button
                          onClick={() => playingAudioId === answerAudioKey && isPlaying ? pauseAudio() : playAudio(answerAudioKey)}
                          variant="outline"
                          className="flex-1"
                        >
                          {playingAudioId === answerAudioKey && isPlaying ? 
                            <Pause className="w-4 h-4 mr-2" /> : 
                            <Play className="w-4 h-4 mr-2" />
                          }
                          {playingAudioId === answerAudioKey && isPlaying ? 'Pause' : 'Play'}
                        </Button>
                        <Button
                          onClick={() => startRecording('answer')}
                          variant="outline"
                          size="icon"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </div>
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

          {/* End Session */}
          <div className="text-center">
            <Button 
              onClick={resetSession}
              variant="outline"
              className="bg-white/90 hover:bg-white"
            >
              End Practice Session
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
              Help your child prepare for school admission interviews with interactive practice sessions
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

        {/* Main Content */}
        <Tabs defaultValue="select" className="max-w-6xl mx-auto">
          <TabsList className="grid w-full grid-cols-2 mb-8 bg-white/90">
            <TabsTrigger value="select" className="text-lg py-3">Select Questions</TabsTrigger>
            <TabsTrigger value="manage" className="text-lg py-3">Manage Questions</TabsTrigger>
          </TabsList>

          {/* Question Selection Tab */}
          <TabsContent value="select" className="space-y-8">
            <Card className="shadow-2xl border-0">
              <CardHeader className="bg-gradient-to-r from-blue-400 to-purple-400 text-white">
                <CardTitle className="text-2xl text-center">
                  Choose 15 Questions for Practice ({selectedQuestions.length}/15)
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
                        className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                          selectedQuestions.includes(question.id) 
                            ? 'border-green-500 bg-green-50' 
                            : 'border-gray-200 bg-white hover:border-blue-300 hover:bg-blue-50'
                        }`}
                        onClick={() => toggleQuestionSelection(question.id)}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium text-gray-800">{question.text}</p>
                            <Badge className={`mt-2 ${getQuestionTypeColor(question.type)}`}>
                              {getQuestionTypeLabel(question.type)}
                            </Badge>
                          </div>
                          {selectedQuestions.includes(question.id) && (
                            <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
                              <div className="w-2 h-2 bg-white rounded-full"></div>
                            </div>
                          )}
                        </div>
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
                          className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                            selectedQuestions.includes(question.id) 
                              ? 'border-green-500 bg-green-50' 
                              : 'border-gray-200 bg-white hover:border-blue-300 hover:bg-blue-50'
                          }`}
                          onClick={() => toggleQuestionSelection(question.id)}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-gray-800">{question.text}</p>
                              <Badge className={`mt-2 ${getQuestionTypeColor(question.type)}`}>
                                {getQuestionTypeLabel(question.type)}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-2">
                              {selectedQuestions.includes(question.id) && (
                                <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
                                  <div className="w-2 h-2 bg-white rounded-full"></div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Start Practice Button */}
                <div className="text-center pt-6 border-t">
                  <Button 
                    onClick={startPracticeSession}
                    disabled={selectedQuestions.length !== 15}
                    className="bg-gradient-to-r from-green-500 to-blue-500 hover:from-green-600 hover:to-blue-600 text-white text-xl px-8 py-4"
                    size="lg"
                  >
                    Start Practice Session
                  </Button>
                  {selectedQuestions.length !== 15 && (
                    <p className="text-sm text-gray-500 mt-2">
                      Please select exactly 15 questions to start practice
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