/**
 * GreenFox Energy - Solar Quote Funnel
 * Handles the multi-step quiz flow with conditional logic
 * Integrates with HubSpot Forms API
 */

// ============================================
// HUBSPOT CONFIGURATION
// Replace these with your actual HubSpot IDs
// ============================================
const HUBSPOT_CONFIG = {
  portalId: 'YOUR_PORTAL_ID',      // e.g., '143575537'
  formGuid: 'YOUR_FORM_GUID'       // e.g., 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'
};

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('solarQuiz');
  const progressFill = document.getElementById('progressFill');
  const backBtn = document.getElementById('backBtn');
  const quoteSummary = document.getElementById('quoteSummary');
  
  // Get all steps (excluding conditional and success)
  const allSteps = Array.from(form.querySelectorAll('.quiz-step'));
  
  // Track state
  let currentStepIndex = 0;
  let stepHistory = [0]; // For back navigation
  let formData = {};
  
  // Step configuration - determines flow order
  const stepFlow = {
    default: [1, 2, 3, 4, 5, 6, 8, 9], // New installation flow
    existing: [1, 7, 8, 9], // Existing solar owner flow
    business: [1, 2, '3b', 4, 5, 6, 8, 9] // Business flow
  };
  
  /**
   * Get the appropriate step flow based on user selections
   */
  function getStepFlow() {
    const solarStatus = formData.solarStatus;
    const location = formData.location;
    
    // If user has existing solar (working or unsure), show service options
    if (solarStatus === 'yes-working' || solarStatus === 'yes-unsure') {
      return stepFlow.existing;
    }
    
    // If business, use business property types
    if (location === 'business') {
      return stepFlow.business;
    }
    
    return stepFlow.default;
  }
  
  /**
   * Get the current step element
   */
  function getStepElement(stepId) {
    return form.querySelector(`.quiz-step[data-step="${stepId}"]`);
  }
  
  /**
   * Calculate and update progress bar
   */
  function updateProgress() {
    const flow = getStepFlow();
    const currentFlowIndex = flow.indexOf(getCurrentStepId());
    const progress = ((currentFlowIndex + 1) / flow.length) * 100;
    progressFill.style.width = `${progress}%`;
  }
  
  /**
   * Get current step ID from history
   */
  function getCurrentStepId() {
    const flow = getStepFlow();
    return flow[currentStepIndex] || flow[0];
  }
  
  /**
   * Show a specific step
   */
  function showStep(stepId) {
    // Hide all steps
    allSteps.forEach(step => step.classList.remove('is-active'));
    
    // Show target step
    const targetStep = getStepElement(stepId);
    if (targetStep) {
      targetStep.classList.add('is-active');
    }
    
    // Update back button visibility
    if (stepHistory.length > 1) {
      backBtn.classList.add('is-visible');
    } else {
      backBtn.classList.remove('is-visible');
    }
    
    // Update progress
    updateProgress();
    
    // Scroll to top smoothly
    window.scrollTo({ top: 0, behavior: 'smooth' });
    
    // Focus first input if present
    const firstInput = targetStep?.querySelector('input:not([type="radio"]):not([type="checkbox"]), textarea');
    if (firstInput) {
      setTimeout(() => firstInput.focus(), 100);
    }
  }
  
  /**
   * Navigate to next step
   */
  function goToNextStep() {
    const flow = getStepFlow();
    const nextIndex = currentStepIndex + 1;
    
    if (nextIndex < flow.length) {
      stepHistory.push(currentStepIndex);
      currentStepIndex = nextIndex;
      showStep(flow[nextIndex]);
    }
  }
  
  /**
   * Navigate to previous step
   */
  function goToPrevStep() {
    if (stepHistory.length > 1) {
      stepHistory.pop();
      currentStepIndex = stepHistory[stepHistory.length - 1];
      const flow = getStepFlow();
      showStep(flow[currentStepIndex]);
    }
  }
  
  /**
   * Validate current step
   */
  function validateCurrentStep() {
    const flow = getStepFlow();
    const currentStepId = flow[currentStepIndex];
    const currentStep = getStepElement(currentStepId);
    
    if (!currentStep) return true;
    
    // Check required radio buttons
    const radioGroups = currentStep.querySelectorAll('input[type="radio"][required]');
    if (radioGroups.length > 0) {
      const groupName = radioGroups[0].name;
      const checked = currentStep.querySelector(`input[name="${groupName}"]:checked`);
      if (!checked) {
        return false;
      }
    }
    
    // Check required text inputs
    const textInputs = currentStep.querySelectorAll('input[required]:not([type="radio"]):not([type="checkbox"]), textarea[required]');
    for (const input of textInputs) {
      if (!input.value.trim()) {
        input.focus();
        return false;
      }
      if (input.pattern && !new RegExp(input.pattern).test(input.value.trim())) {
        input.focus();
        return false;
      }
    }
    
    // Check required checkboxes
    const requiredCheckbox = currentStep.querySelector('input[type="checkbox"][required]');
    if (requiredCheckbox && !requiredCheckbox.checked) {
      return false;
    }
    
    return true;
  }
  
  /**
   * Collect form data from current step
   */
  function collectStepData() {
    const flow = getStepFlow();
    const currentStepId = flow[currentStepIndex];
    const currentStep = getStepElement(currentStepId);
    
    if (!currentStep) return;
    
    // Collect radio values
    const radios = currentStep.querySelectorAll('input[type="radio"]:checked');
    radios.forEach(radio => {
      formData[radio.name] = radio.value;
    });
    
    // Collect text inputs
    const inputs = currentStep.querySelectorAll('input:not([type="radio"]):not([type="checkbox"]), textarea');
    inputs.forEach(input => {
      if (input.value.trim()) {
        formData[input.name] = input.value.trim();
      }
    });
    
    // Collect checkboxes
    const checkboxes = currentStep.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach(checkbox => {
      formData[checkbox.name] = checkbox.checked;
    });
  }
  
  /**
   * Show success step with summary
   */
  function showSuccess() {
    // Hide all steps
    allSteps.forEach(step => step.classList.remove('is-active'));
    
    // Show success step
    const successStep = getStepElement('success');
    if (successStep) {
      successStep.classList.add('is-active');
    }
    
    // Hide back button
    backBtn.classList.remove('is-visible');
    
    // Build summary
    buildSummary();
    
    // Set progress to 100%
    progressFill.style.width = '100%';
    
    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  
  /**
   * Build the summary display
   */
  function buildSummary() {
    if (!quoteSummary) return;
    
    const labels = {
      solarStatus: 'Solar status',
      location: 'Property location',
      propertyType: 'Property type',
      systemSize: 'System size',
      battery: 'Battery storage',
      timeline: 'Timeline',
      supportType: 'Support needed',
      postcode: 'Postcode',
      firstName: 'First name',
      lastName: 'Last name',
      email: 'Email',
      phone: 'Phone'
    };
    
    const displayValues = {
      'not-yet': 'New to solar',
      'yes-working': 'Has solar - working',
      'yes-unsure': 'Has solar - needs check',
      'home': 'Home',
      'business': 'Business',
      'detached': 'Detached house',
      'semi-detached': 'Semi-detached',
      'terraced': 'Terraced house',
      'bungalow': 'Bungalow',
      'flat': 'Flat',
      'office': 'Office',
      'warehouse': 'Warehouse',
      'retail': 'Retail',
      'farm': 'Farm / Agricultural',
      'small': 'Small (4-8 panels)',
      'medium': 'Medium (8-12 panels)',
      'large': 'Large (12+ panels)',
      'unsure': 'Not sure yet',
      'yes': 'Yes, interested',
      'maybe': 'Maybe',
      'no': 'Not right now',
      'asap': 'As soon as possible',
      '1-3-months': 'Within 1-3 months',
      '3-6-months': '3-6 months',
      'just-exploring': 'Just exploring',
      'health-check': 'System health check',
      'add-battery': 'Add battery storage',
      'expand-system': 'Expand system',
      'maintenance': 'Maintenance plan'
    };
    
    let html = '<h3>Your quote request</h3><dl>';
    
    for (const [key, label] of Object.entries(labels)) {
      if (formData[key] && key !== 'consent' && key !== 'notes') {
        const value = displayValues[formData[key]] || formData[key];
        html += `<dt>${label}</dt><dd>${value}</dd>`;
      }
    }
    
    html += '</dl>';
    quoteSummary.innerHTML = html;
  }
  
  /**
   * Map form data to HubSpot field names
   */
  function mapToHubSpotFields(data) {
    // Map our form fields to HubSpot property internal names
    const fieldMapping = {
      firstName: 'firstname',
      lastName: 'lastname',
      email: 'email',
      phone: 'phone',
      postcode: 'zip',
      solarStatus: 'solar_status',
      location: 'property_location',
      propertyType: 'property_type',
      systemSize: 'system_size_interest',
      battery: 'battery_interest',
      timeline: 'solar_timeline',
      supportType: 'support_type_needed',
      notes: 'message'
    };

    // Human-readable values for HubSpot
    const valueMapping = {
      'not-yet': 'Not yet',
      'yes-working': 'Yes - working well',
      'yes-unsure': 'Yes - unsure if working',
      'home': 'Home',
      'business': 'Business',
      'detached': 'Detached',
      'semi-detached': 'Semi-detached',
      'terraced': 'Terraced',
      'bungalow': 'Bungalow',
      'flat': 'Flat',
      'office': 'Office',
      'warehouse': 'Warehouse',
      'retail': 'Retail',
      'farm': 'Farm/Agricultural',
      'other': 'Other',
      'small': 'Small (4-8 panels)',
      'medium': 'Medium (8-12 panels)',
      'large': 'Large (12+ panels)',
      'unsure': 'Not sure',
      'yes': 'Yes',
      'maybe': 'Maybe',
      'no': 'No',
      'asap': 'ASAP',
      '1-3-months': '1-3 months',
      '3-6-months': '3-6 months',
      'just-exploring': 'Just exploring',
      'health-check': 'Health check',
      'add-battery': 'Add battery',
      'expand-system': 'Expand system',
      'maintenance': 'Maintenance plan'
    };

    const fields = [];

    for (const [formKey, hubspotKey] of Object.entries(fieldMapping)) {
      if (data[formKey] !== undefined && data[formKey] !== '' && formKey !== 'consent') {
        let value = data[formKey];
        
        // Convert to human-readable if mapping exists
        if (valueMapping[value]) {
          value = valueMapping[value];
        }
        
        fields.push({
          objectTypeId: '0-1', // Contact object
          name: hubspotKey,
          value: String(value)
        });
      }
    }

    // Add lead source
    fields.push({
      objectTypeId: '0-1',
      name: 'lead_source_page',
      value: 'Solar Quote Funnel'
    });

    return fields;
  }

  /**
   * Submit data to HubSpot Forms API
   */
  async function submitToHubSpot(data) {
    const { portalId, formGuid } = HUBSPOT_CONFIG;
    
    // Check if HubSpot is configured
    if (portalId === 'YOUR_PORTAL_ID' || formGuid === 'YOUR_FORM_GUID') {
      console.warn('HubSpot not configured. Form data:', data);
      return { success: true, message: 'HubSpot not configured - data logged to console' };
    }

    const url = `https://api.hsforms.com/submissions/v3/integration/submit/${portalId}/${formGuid}`;

    const payload = {
      fields: mapToHubSpotFields(data),
      context: {
        pageUri: window.location.href,
        pageName: document.title,
      },
      legalConsentOptions: {
        consent: {
          consentToProcess: true,
          text: "I agree to allow GreenFox Energy to store and process my personal data.",
          communications: [
            {
              value: true,
              subscriptionTypeId: 999, // Replace with your subscription type ID if using marketing emails
              text: "I agree to receive marketing communications from GreenFox Energy."
            }
          ]
        }
      }
    };

    // Add HubSpot tracking cookie if available
    const hutk = document.cookie.match(/hubspotutk=([^;]*)/);
    if (hutk) {
      payload.context.hutk = hutk[1];
    }

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        console.log('Successfully submitted to HubSpot');
        return { success: true };
      } else {
        const errorData = await response.json();
        console.error('HubSpot submission error:', errorData);
        return { success: false, error: errorData };
      }
    } catch (error) {
      console.error('Failed to submit to HubSpot:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Handle form submission
   */
  async function handleSubmit(e) {
    e.preventDefault();
    
    if (!validateCurrentStep()) {
      return;
    }
    
    collectStepData();
    
    // Log form data
    console.log('Form submitted:', formData);
    
    // Submit to HubSpot
    const hubspotResult = await submitToHubSpot(formData);
    
    if (!hubspotResult.success && HUBSPOT_CONFIG.portalId !== 'YOUR_PORTAL_ID') {
      // Optionally handle error - still show success to user
      // but you might want to log this or send to a backup
      console.error('HubSpot submission failed, but showing success to user');
    }
    
    // Show success
    showSuccess();
  }
  
  // Event Listeners
  
  // Handle radio button changes - auto advance
  form.addEventListener('change', (e) => {
    if (e.target.type === 'radio') {
      collectStepData();
      
      // Small delay for visual feedback
      setTimeout(() => {
        goToNextStep();
      }, 300);
    }
  });
  
  // Handle continue button clicks
  form.addEventListener('click', (e) => {
    if (e.target.matches('[data-action="next"]')) {
      if (validateCurrentStep()) {
        collectStepData();
        goToNextStep();
      }
    }
  });
  
  // Handle form submission
  form.addEventListener('submit', handleSubmit);
  
  // Handle back button
  backBtn.addEventListener('click', goToPrevStep);
  
  // Handle keyboard navigation
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && stepHistory.length > 1) {
      goToPrevStep();
    }
  });
  
  // Initialize
  showStep(1);
  updateProgress();
});
