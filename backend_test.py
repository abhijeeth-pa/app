import requests
import sys
import json
from datetime import datetime

class VRMeetingAPITester:
    def __init__(self, base_url="https://immersive-meet.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.token = None
        self.user_data = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
        
        result = {
            "test": name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} - {name}")
        if details:
            print(f"    Details: {details}")

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        
        if headers:
            test_headers.update(headers)

        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=10)

            success = response.status_code == expected_status
            details = f"Status: {response.status_code}"
            
            if success and response.content:
                try:
                    response_data = response.json()
                    details += f", Response: {json.dumps(response_data, indent=2)[:200]}..."
                    return success, response_data
                except:
                    return success, {}
            elif not success:
                try:
                    error_data = response.json()
                    details += f", Error: {error_data}"
                except:
                    details += f", Raw response: {response.text[:200]}"
            
            self.log_test(name, success, details)
            return success, response.json() if success and response.content else {}

        except requests.exceptions.RequestException as e:
            self.log_test(name, False, f"Request failed: {str(e)}")
            return False, {}
        except Exception as e:
            self.log_test(name, False, f"Unexpected error: {str(e)}")
            return False, {}

    def test_signup(self):
        """Test user signup"""
        timestamp = datetime.now().strftime('%H%M%S')
        test_user = {
            "email": f"test_user_{timestamp}@example.com",
            "password": "TestPass123!",
            "name": f"Test User {timestamp}"
        }
        
        success, response = self.run_test(
            "User Signup",
            "POST",
            "auth/signup",
            200,
            data=test_user
        )
        
        if success and 'token' in response:
            self.token = response['token']
            self.user_data = response['user']
            return True
        return False

    def test_login(self):
        """Test user login with existing credentials"""
        if not self.user_data:
            return False
            
        login_data = {
            "email": self.user_data['email'],
            "password": "TestPass123!"
        }
        
        success, response = self.run_test(
            "User Login",
            "POST", 
            "auth/login",
            200,
            data=login_data
        )
        
        if success and 'token' in response:
            self.token = response['token']
            return True
        return False

    def test_get_current_user(self):
        """Test getting current user info"""
        success, response = self.run_test(
            "Get Current User",
            "GET",
            "auth/me",
            200
        )
        return success

    def test_create_meeting(self):
        """Test creating a meeting"""
        meeting_data = {
            "name": f"Test Meeting {datetime.now().strftime('%H:%M:%S')}"
        }
        
        success, response = self.run_test(
            "Create Meeting",
            "POST",
            "meetings",
            200,
            data=meeting_data
        )
        
        if success and 'id' in response:
            self.meeting_id = response['id']
            return True
        return False

    def test_get_meetings(self):
        """Test getting all meetings"""
        success, response = self.run_test(
            "Get All Meetings",
            "GET",
            "meetings",
            200
        )
        return success

    def test_get_specific_meeting(self):
        """Test getting a specific meeting"""
        if not hasattr(self, 'meeting_id'):
            self.log_test("Get Specific Meeting", False, "No meeting ID available")
            return False
            
        success, response = self.run_test(
            "Get Specific Meeting",
            "GET",
            f"meetings/{self.meeting_id}",
            200
        )
        return success

    def test_update_avatar(self):
        """Test updating user avatar color"""
        success, response = self.run_test(
            "Update Avatar Color",
            "PUT",
            "users/avatar?avatar_color=%23FF5733",
            200
        )
        return success

    def test_invalid_endpoints(self):
        """Test invalid endpoints return proper errors"""
        # Test invalid login
        success, _ = self.run_test(
            "Invalid Login",
            "POST",
            "auth/login",
            401,
            data={"email": "invalid@test.com", "password": "wrong"}
        )
        
        # Test accessing protected endpoint without token
        old_token = self.token
        self.token = None
        success2, _ = self.run_test(
            "Unauthorized Access",
            "GET",
            "auth/me",
            403  # Backend returns 403, not 401
        )
        self.token = old_token
        
        # Test non-existent meeting
        success3, _ = self.run_test(
            "Non-existent Meeting",
            "GET",
            "meetings/invalid-id",
            404
        )
        
        return success and success2 and success3

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting VR Meeting API Tests")
        print(f"Testing against: {self.base_url}")
        print("=" * 50)
        
        # Authentication tests
        print("\n🔐 Testing Authentication...")
        if not self.test_signup():
            print("❌ Signup failed, stopping tests")
            return False
            
        if not self.test_get_current_user():
            print("❌ Get current user failed")
            
        # Meeting tests
        print("\n📅 Testing Meeting Management...")
        if not self.test_create_meeting():
            print("❌ Create meeting failed")
            
        self.test_get_meetings()
        self.test_get_specific_meeting()
        
        # Additional tests
        print("\n🎨 Testing Additional Features...")
        self.test_update_avatar()
        
        print("\n🚫 Testing Error Handling...")
        self.test_invalid_endpoints()
        
        # Test login with created user
        print("\n🔄 Testing Login with Created User...")
        self.test_login()
        
        print("\n" + "=" * 50)
        print(f"📊 Test Results: {self.tests_passed}/{self.tests_run} passed")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return True
        else:
            print("⚠️  Some tests failed")
            failed_tests = [r for r in self.test_results if not r['success']]
            print("Failed tests:")
            for test in failed_tests:
                print(f"  - {test['test']}: {test['details']}")
            return False

def main():
    tester = VRMeetingAPITester()
    success = tester.run_all_tests()
    
    # Save detailed results
    with open('/app/test_reports/backend_api_results.json', 'w') as f:
        json.dump({
            'summary': {
                'total_tests': tester.tests_run,
                'passed_tests': tester.tests_passed,
                'success_rate': f"{(tester.tests_passed/tester.tests_run)*100:.1f}%" if tester.tests_run > 0 else "0%",
                'timestamp': datetime.now().isoformat()
            },
            'detailed_results': tester.test_results
        }, f, indent=2)
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())