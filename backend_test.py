import requests
import sys
import json
from datetime import datetime

class KindergartenAPITester:
    def __init__(self, base_url="https://voice-prep.preview.emergentagent.com"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.created_question_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, expected_count=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)

            print(f"   Status Code: {response.status_code}")
            
            success = response.status_code == expected_status
            
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                
                # Additional validation for specific endpoints
                if expected_count is not None:
                    try:
                        response_data = response.json()
                        if isinstance(response_data, list):
                            actual_count = len(response_data)
                            if actual_count == expected_count:
                                print(f"   ✅ Count validation passed: {actual_count} items")
                            else:
                                print(f"   ⚠️  Count mismatch: expected {expected_count}, got {actual_count}")
                        else:
                            print(f"   ℹ️  Response is not a list, skipping count validation")
                    except Exception as e:
                        print(f"   ⚠️  Could not validate count: {e}")
                
                return True, response.json() if response.content and response.headers.get('content-type', '').startswith('application/json') else {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    print(f"   Error details: {error_detail}")
                except:
                    print(f"   Response text: {response.text}")
                return False, {}

        except requests.exceptions.Timeout:
            print(f"❌ Failed - Request timeout")
            return False, {}
        except requests.exceptions.ConnectionError:
            print(f"❌ Failed - Connection error")
            return False, {}
        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_root_endpoint(self):
        """Test root endpoint"""
        success, response = self.run_test(
            "Root Endpoint",
            "GET",
            "",
            200
        )
        return success

    def test_get_all_questions(self):
        """Test getting all questions"""
        success, response = self.run_test(
            "Get All Questions",
            "GET",
            "api/questions",
            200,
            expected_count=40  # Should have 40 preloaded questions
        )
        
        if success and isinstance(response, list):
            # Validate question structure
            if len(response) > 0:
                sample_question = response[0]
                required_fields = ['id', 'text', 'category', 'type', 'is_preloaded']
                missing_fields = [field for field in required_fields if field not in sample_question]
                if missing_fields:
                    print(f"   ⚠️  Missing fields in question: {missing_fields}")
                else:
                    print(f"   ✅ Question structure validation passed")
                    
                # Check for different question types
                types_found = set(q.get('type') for q in response)
                expected_types = {'name', 'color', 'number', 'shape', 'general'}
                if expected_types.issubset(types_found):
                    print(f"   ✅ All expected question types found: {types_found}")
                else:
                    missing_types = expected_types - types_found
                    print(f"   ⚠️  Missing question types: {missing_types}")
        
        return success

    def test_get_preloaded_questions(self):
        """Test getting preloaded questions only"""
        success, response = self.run_test(
            "Get Preloaded Questions",
            "GET",
            "api/questions/preloaded",
            200,
            expected_count=40
        )
        
        if success and isinstance(response, list):
            # Validate all are preloaded
            non_preloaded = [q for q in response if not q.get('is_preloaded', False)]
            if non_preloaded:
                print(f"   ⚠️  Found {len(non_preloaded)} non-preloaded questions in preloaded endpoint")
            else:
                print(f"   ✅ All questions are correctly marked as preloaded")
        
        return success

    def test_create_custom_question(self):
        """Test creating a custom question"""
        test_question = {
            "text": f"Test question created at {datetime.now().strftime('%H:%M:%S')}",
            "category": "custom",
            "type": "personal"
        }
        
        success, response = self.run_test(
            "Create Custom Question",
            "POST",
            "api/questions",
            200,
            data=test_question
        )
        
        if success and 'id' in response:
            self.created_question_id = response['id']
            print(f"   ✅ Created question with ID: {self.created_question_id}")
            
            # Validate response structure
            if response.get('category') == 'custom' and not response.get('is_preloaded', True):
                print(f"   ✅ Question correctly marked as custom")
            else:
                print(f"   ⚠️  Question not properly marked as custom")
        
        return success

    def test_create_practice_session_invalid(self):
        """Test creating practice session with wrong number of questions"""
        invalid_session = {
            "selected_questions": ["test1", "test2"]  # Only 2 questions, should fail
        }
        
        success, response = self.run_test(
            "Create Practice Session (Invalid - Wrong Count)",
            "POST",
            "api/practice-session",
            400,  # Should fail with 400
            data=invalid_session
        )
        return success

    def test_create_practice_session_valid(self):
        """Test creating practice session with exactly 15 questions"""
        # First get some question IDs
        questions_response = requests.get(f"{self.base_url}/api/questions")
        if questions_response.status_code != 200:
            print("   ❌ Could not fetch questions for practice session test")
            return False
            
        questions = questions_response.json()
        if len(questions) < 15:
            print(f"   ❌ Not enough questions available: {len(questions)}")
            return False
            
        # Select first 15 questions
        selected_questions = [q['id'] for q in questions[:15]]
        
        valid_session = {
            "selected_questions": selected_questions
        }
        
        success, response = self.run_test(
            "Create Practice Session (Valid - 15 Questions)",
            "POST",
            "api/practice-session",
            200,
            data=valid_session
        )
        
        if success and 'id' in response:
            print(f"   ✅ Created practice session with ID: {response['id']}")
            # Store session ID for potential future tests
            self.practice_session_id = response['id']
        
        return success

    def test_get_practice_sessions(self):
        """Test getting all practice sessions"""
        success, response = self.run_test(
            "Get Practice Sessions",
            "GET",
            "api/practice-sessions",
            200
        )
        
        if success and isinstance(response, list):
            print(f"   ✅ Found {len(response)} practice sessions")
        
        return success

    def test_delete_preloaded_question(self):
        """Test deleting a preloaded question (should fail)"""
        # Get a preloaded question ID
        questions_response = requests.get(f"{self.base_url}/api/questions/preloaded")
        if questions_response.status_code != 200:
            print("   ❌ Could not fetch preloaded questions")
            return False
            
        questions = questions_response.json()
        if not questions:
            print("   ❌ No preloaded questions found")
            return False
            
        preloaded_id = questions[0]['id']
        
        success, response = self.run_test(
            "Delete Preloaded Question (Should Fail)",
            "DELETE",
            f"api/questions/{preloaded_id}",
            400  # Should fail with 400
        )
        return success

    def test_delete_custom_question(self):
        """Test deleting a custom question (should succeed)"""
        if not self.created_question_id:
            print("   ❌ No custom question ID available for deletion test")
            return False
            
        success, response = self.run_test(
            "Delete Custom Question",
            "DELETE",
            f"api/questions/{self.created_question_id}",
            200
        )
        return success

    def test_delete_nonexistent_question(self):
        """Test deleting a non-existent question"""
        fake_id = "nonexistent-question-id"
        
        success, response = self.run_test(
            "Delete Non-existent Question",
            "DELETE",
            f"api/questions/{fake_id}",
            404
        )
        return success

def main():
    print("🚀 Starting Kindergarten Interview Prep API Tests")
    print("=" * 60)
    
    tester = KindergartenAPITester()
    
    # Run all tests
    test_methods = [
        tester.test_root_endpoint,
        tester.test_get_all_questions,
        tester.test_get_preloaded_questions,
        tester.test_create_custom_question,
        tester.test_create_practice_session_invalid,
        tester.test_create_practice_session_valid,
        tester.test_get_practice_sessions,
        tester.test_delete_preloaded_question,
        tester.test_delete_custom_question,
        tester.test_delete_nonexistent_question
    ]
    
    for test_method in test_methods:
        try:
            test_method()
        except Exception as e:
            print(f"❌ Test {test_method.__name__} failed with exception: {e}")
            tester.tests_run += 1
    
    # Print final results
    print("\n" + "=" * 60)
    print(f"📊 Test Results: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        failed_tests = tester.tests_run - tester.tests_passed
        print(f"⚠️  {failed_tests} test(s) failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())