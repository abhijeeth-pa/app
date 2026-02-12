import requests
import json
from datetime import datetime

# Test configuration
BASE_URL = "https://immersive-meet.preview.emergentagent.com"
API_URL = f"{BASE_URL}/api"

def test_api():
    print("🚀 VR Meeting API Testing")
    print(f"Base URL: {BASE_URL}")
    print("=" * 50)
    
    results = {
        "total_tests": 0,
        "passed_tests": 0,
        "failed_tests": [],
        "test_details": []
    }
    
    # Test 1: User Signup
    print("\n1️⃣ Testing User Signup...")
    results["total_tests"] += 1
    
    timestamp = datetime.now().strftime('%H%M%S')
    signup_data = {
        "email": f"test_user_{timestamp}@example.com",
        "password": "TestPass123!",
        "name": f"Test User {timestamp}"
    }
    
    try:
        response = requests.post(f"{API_URL}/auth/signup", json=signup_data, timeout=10)
        if response.status_code == 200:
            data = response.json()
            if 'token' in data and 'user' in data:
                print("✅ Signup successful")
                results["passed_tests"] += 1
                token = data['token']
                user_data = data['user']
                results["test_details"].append({"test": "signup", "status": "pass", "details": "User created successfully"})
            else:
                print("❌ Signup failed - missing token or user data")
                results["failed_tests"].append("Signup - missing data")
                results["test_details"].append({"test": "signup", "status": "fail", "details": "Missing token or user data"})
                return results
        else:
            print(f"❌ Signup failed - Status: {response.status_code}, Response: {response.text}")
            results["failed_tests"].append(f"Signup - HTTP {response.status_code}")
            results["test_details"].append({"test": "signup", "status": "fail", "details": f"HTTP {response.status_code}"})
            return results
    except Exception as e:
        print(f"❌ Signup failed - Error: {str(e)}")
        results["failed_tests"].append(f"Signup - {str(e)}")
        results["test_details"].append({"test": "signup", "status": "fail", "details": str(e)})
        return results
    
    # Test 2: Get Current User
    print("\n2️⃣ Testing Get Current User...")
    results["total_tests"] += 1
    
    try:
        headers = {'Authorization': f'Bearer {token}'}
        response = requests.get(f"{API_URL}/auth/me", headers=headers, timeout=10)
        if response.status_code == 200:
            print("✅ Get current user successful")
            results["passed_tests"] += 1
            results["test_details"].append({"test": "get_user", "status": "pass", "details": "User data retrieved"})
        else:
            print(f"❌ Get current user failed - Status: {response.status_code}")
            results["failed_tests"].append(f"Get User - HTTP {response.status_code}")
            results["test_details"].append({"test": "get_user", "status": "fail", "details": f"HTTP {response.status_code}"})
    except Exception as e:
        print(f"❌ Get current user failed - Error: {str(e)}")
        results["failed_tests"].append(f"Get User - {str(e)}")
        results["test_details"].append({"test": "get_user", "status": "fail", "details": str(e)})
    
    # Test 3: Create Meeting
    print("\n3️⃣ Testing Create Meeting...")
    results["total_tests"] += 1
    
    meeting_data = {"name": f"Test Meeting {timestamp}"}
    
    try:
        response = requests.post(f"{API_URL}/meetings", json=meeting_data, headers=headers, timeout=10)
        if response.status_code == 200:
            data = response.json()
            if 'id' in data:
                print("✅ Create meeting successful")
                results["passed_tests"] += 1
                meeting_id = data['id']
                results["test_details"].append({"test": "create_meeting", "status": "pass", "details": f"Meeting created with ID: {meeting_id}"})
            else:
                print("❌ Create meeting failed - missing meeting ID")
                results["failed_tests"].append("Create Meeting - missing ID")
                results["test_details"].append({"test": "create_meeting", "status": "fail", "details": "Missing meeting ID"})
        else:
            print(f"❌ Create meeting failed - Status: {response.status_code}, Response: {response.text}")
            results["failed_tests"].append(f"Create Meeting - HTTP {response.status_code}")
            results["test_details"].append({"test": "create_meeting", "status": "fail", "details": f"HTTP {response.status_code}"})
    except Exception as e:
        print(f"❌ Create meeting failed - Error: {str(e)}")
        results["failed_tests"].append(f"Create Meeting - {str(e)}")
        results["test_details"].append({"test": "create_meeting", "status": "fail", "details": str(e)})
    
    # Test 4: Get All Meetings
    print("\n4️⃣ Testing Get All Meetings...")
    results["total_tests"] += 1
    
    try:
        response = requests.get(f"{API_URL}/meetings", headers=headers, timeout=10)
        if response.status_code == 200:
            meetings = response.json()
            print(f"✅ Get meetings successful - Found {len(meetings)} meetings")
            results["passed_tests"] += 1
            results["test_details"].append({"test": "get_meetings", "status": "pass", "details": f"Retrieved {len(meetings)} meetings"})
        else:
            print(f"❌ Get meetings failed - Status: {response.status_code}")
            results["failed_tests"].append(f"Get Meetings - HTTP {response.status_code}")
            results["test_details"].append({"test": "get_meetings", "status": "fail", "details": f"HTTP {response.status_code}"})
    except Exception as e:
        print(f"❌ Get meetings failed - Error: {str(e)}")
        results["failed_tests"].append(f"Get Meetings - {str(e)}")
        results["test_details"].append({"test": "get_meetings", "status": "fail", "details": str(e)})
    
    # Test 5: Get Specific Meeting
    if 'meeting_id' in locals():
        print("\n5️⃣ Testing Get Specific Meeting...")
        results["total_tests"] += 1
        
        try:
            response = requests.get(f"{API_URL}/meetings/{meeting_id}", headers=headers, timeout=10)
            if response.status_code == 200:
                print("✅ Get specific meeting successful")
                results["passed_tests"] += 1
                results["test_details"].append({"test": "get_specific_meeting", "status": "pass", "details": "Meeting retrieved successfully"})
            else:
                print(f"❌ Get specific meeting failed - Status: {response.status_code}")
                results["failed_tests"].append(f"Get Specific Meeting - HTTP {response.status_code}")
                results["test_details"].append({"test": "get_specific_meeting", "status": "fail", "details": f"HTTP {response.status_code}"})
        except Exception as e:
            print(f"❌ Get specific meeting failed - Error: {str(e)}")
            results["failed_tests"].append(f"Get Specific Meeting - {str(e)}")
            results["test_details"].append({"test": "get_specific_meeting", "status": "fail", "details": str(e)})
    
    # Test 6: Login with created user
    print("\n6️⃣ Testing Login...")
    results["total_tests"] += 1
    
    login_data = {
        "email": signup_data["email"],
        "password": signup_data["password"]
    }
    
    try:
        response = requests.post(f"{API_URL}/auth/login", json=login_data, timeout=10)
        if response.status_code == 200:
            data = response.json()
            if 'token' in data:
                print("✅ Login successful")
                results["passed_tests"] += 1
                results["test_details"].append({"test": "login", "status": "pass", "details": "Login successful"})
            else:
                print("❌ Login failed - missing token")
                results["failed_tests"].append("Login - missing token")
                results["test_details"].append({"test": "login", "status": "fail", "details": "Missing token"})
        else:
            print(f"❌ Login failed - Status: {response.status_code}")
            results["failed_tests"].append(f"Login - HTTP {response.status_code}")
            results["test_details"].append({"test": "login", "status": "fail", "details": f"HTTP {response.status_code}"})
    except Exception as e:
        print(f"❌ Login failed - Error: {str(e)}")
        results["failed_tests"].append(f"Login - {str(e)}")
        results["test_details"].append({"test": "login", "status": "fail", "details": str(e)})
    
    # Test 7: Error handling - Invalid credentials
    print("\n7️⃣ Testing Error Handling...")
    results["total_tests"] += 1
    
    try:
        invalid_login = {"email": "invalid@test.com", "password": "wrong"}
        response = requests.post(f"{API_URL}/auth/login", json=invalid_login, timeout=10)
        if response.status_code == 401:
            print("✅ Error handling works - Invalid login properly rejected")
            results["passed_tests"] += 1
            results["test_details"].append({"test": "error_handling", "status": "pass", "details": "Invalid login properly rejected"})
        else:
            print(f"❌ Error handling failed - Expected 401, got {response.status_code}")
            results["failed_tests"].append(f"Error Handling - Expected 401, got {response.status_code}")
            results["test_details"].append({"test": "error_handling", "status": "fail", "details": f"Expected 401, got {response.status_code}"})
    except Exception as e:
        print(f"❌ Error handling test failed - Error: {str(e)}")
        results["failed_tests"].append(f"Error Handling - {str(e)}")
        results["test_details"].append({"test": "error_handling", "status": "fail", "details": str(e)})
    
    # Summary
    print("\n" + "=" * 50)
    print(f"📊 Test Summary: {results['passed_tests']}/{results['total_tests']} passed")
    
    if results["failed_tests"]:
        print("\n❌ Failed Tests:")
        for failure in results["failed_tests"]:
            print(f"  - {failure}")
    
    if results["passed_tests"] == results["total_tests"]:
        print("\n🎉 All backend API tests passed!")
    else:
        print(f"\n⚠️  {len(results['failed_tests'])} tests failed")
    
    return results

if __name__ == "__main__":
    results = test_api()
    
    # Save results
    with open('/app/test_reports/backend_api_results.json', 'w') as f:
        json.dump(results, f, indent=2)
    
    print(f"\n📄 Results saved to /app/test_reports/backend_api_results.json")